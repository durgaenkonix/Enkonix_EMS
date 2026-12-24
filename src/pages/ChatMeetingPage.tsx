import React, { useEffect, useState, useRef } from "react";
import {
  collection,
  getDocs,
  doc,
  setDoc,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  getDoc,
  where,
  deleteDoc,
  updateDoc,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import { getAuth } from "firebase/auth";
import { useAuthStore } from "../store/authStore";
import { v4 as uuidv4 } from "uuid";
import {
  Search,
  Users,
  Globe,
  MessageCircle,
  Trash2,
  Edit2,
  Plus,
  X,
} from "lucide-react";

interface Employee {
  id: string;
  name: string;
  email?: string;
  online?: boolean;
}

interface GroupChatMeta {
  id: string;
  members: string[];
  name: string;
}

function formatTimestamp(timestamp: any): string {
  if (!timestamp?.toDate) return "";
  const date = timestamp.toDate();
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function ChatPage() {
  const auth = getAuth();
  const user = auth.currentUser;
  const { userData } = useAuthStore();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [chatMode, setChatMode] = useState<"global" | "private" | "group">(
    "global"
  );
  const [chatId, setChatId] = useState<string>("globalRoom");
  const [messages, setMessages] = useState<any[]>([]);
  const [newMsg, setNewMsg] = useState("");
  const [currentUserName, setCurrentUserName] = useState("Employee");
  const [activeChatName, setActiveChatName] = useState("Global Chat");
  const [userGroups, setUserGroups] = useState<GroupChatMeta[]>([]);
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const [searchTerm, setSearchTerm] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [creatingGroup, setCreatingGroup] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const loadDirectory = async () => {
      try {
        // Read-only minimal chat directory (server rules deny broad employee/user listing).
        const dirSnap = await getDocs(collection(db, "chatDirectory"));
        const byKey = new Map<string, Employee>();
        dirSnap.docs.forEach((d) => {
          const data = d.data();
          const key = (data.email || d.id).toLowerCase();
          byKey.set(key, {
            id: data.uid || d.id,
            name: data.name || data.email || "Employee",
            email: data.email,
            online: data.online,
          });
        });
        const all = Array.from(byKey.values());
        const self = all.find(
          (e) =>
            e.id === user?.uid ||
            (e.email && user?.email && e.email.toLowerCase() === user.email.toLowerCase())
        );
        setCurrentUserName(
          userData?.fullName || self?.name || user?.displayName || user?.email || "Employee"
        );
        setEmployees(
          all.filter(
            (e) =>
              e.id !== user?.uid &&
              (!e.email || !user?.email || e.email.toLowerCase() !== user.email.toLowerCase())
          )
        );
      } catch (err) {
        console.error("Failed to load chat directory:", err);
      }
    };
    loadDirectory();
  }, [user?.uid, user?.email, userData?.fullName]);

  useEffect(() => {
    if (!user?.uid) return;
    const q = query(
      collection(db, "groupChatsMeta"),
      where("members", "array-contains", user.uid)
    );
    const unsub = onSnapshot(q, (snapshot) => {
      const groups = snapshot.docs.map(
        (doc) => ({ id: doc.id, ...doc.data() } as GroupChatMeta)
      );
      setUserGroups(groups);
    });
    return () => unsub();
  }, [user?.uid]);

  useEffect(() => {
    if (!chatId) return;
    const base =
      chatMode === "global"
        ? `globalChats/${chatId}`
        : chatMode === "private"
        ? `privateChats/${chatId}`
        : `groupChats/${chatId}`;
    const q = query(collection(db, `${base}/messages`), orderBy("timestamp"));
    const unsub = onSnapshot(q, (snap) => {
      const msgList = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      setMessages(msgList);
      const unread = msgList.filter(
        (msg) => !msg.readBy?.includes(user?.uid)
      ).length;
      setUnreadCounts((prev) => ({ ...prev, [chatId]: unread }));
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    });
    return () => unsub();
  }, [chatId, chatMode]);

  const isAdmin = useAuthStore.getState().userData?.role === "admin";

  const clearChatHistory = async () => {
    if (!isAdmin) {
      alert("Only administrators can clear chat history.");
      return;
    }
    if (!window.confirm("Are you sure you want to delete all messages in this chat for everyone?")) {
      return;
    }
    try {
      const base =
        chatMode === "global"
          ? `globalChats/${chatId}`
          : chatMode === "private"
          ? `privateChats/${chatId}`
          : `groupChats/${chatId}`;
      const snap = await getDocs(collection(db, `${base}/messages`));
      await Promise.all(
        snap.docs.map((docSnap) =>
          deleteDoc(doc(db, `${base}/messages/${docSnap.id}`))
        )
      );
      alert("Chat history cleared.");
    } catch (error) {
      console.error("Failed to clear chat history:", error);
      alert("Failed to clear chat history.");
    }
  };

  const handleChatSwitch = (
    mode: "global" | "private" | "group",
    id: string,
    name: string
  ) => {
    setChatId(id);
    setChatMode(mode);
    setActiveChatName(name);
    setUnreadCounts((prev) => ({ ...prev, [id]: 0 }));
  };

  const sendMessage = async () => {
    if (!newMsg.trim() || !user?.uid) return;
    const base =
      chatMode === "global"
        ? `globalChats/${chatId}`
        : chatMode === "private"
        ? `privateChats/${chatId}`
        : `groupChats/${chatId}`;
    try {
      await addDoc(collection(db, `${base}/messages`), {
        text: newMsg.trim(),
        sender: user.uid,
        senderName: currentUserName,
        timestamp: serverTimestamp(),
        readBy: [user.uid],
      });
      setNewMsg("");
    } catch (err) {
      console.error("Failed to send message:", err);
      alert("Failed to send message.");
    }
  };

  const createGroupChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newGroupName.trim();
    if (!trimmed || !user?.uid) return;
    setCreatingGroup(true);
    try {
      const groupId = uuidv4();
      const members = Array.from(new Set([user.uid, ...selectedMembers]));
      await setDoc(doc(db, "groupChatsMeta", groupId), {
        id: groupId,
        name: trimmed,
        members,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
      });
      setNewGroupName("");
      setSelectedMembers([]);
      setShowGroupModal(false);
      handleChatSwitch("group", groupId, trimmed);
    } catch (err) {
      console.error("Failed to create group chat:", err);
      alert("Failed to create group chat.");
    } finally {
      setCreatingGroup(false);
    }
  };

  const deleteMessage = async (msgId: string) => {
    const base =
      chatMode === "global"
        ? `globalChats/${chatId}`
        : chatMode === "private"
        ? `privateChats/${chatId}`
        : `groupChats/${chatId}`;
    await deleteDoc(doc(db, `${base}/messages/${msgId}`));
  };

  const updateMessage = async (msgId: string) => {
    const base =
      chatMode === "global"
        ? `globalChats/${chatId}`
        : chatMode === "private"
        ? `privateChats/${chatId}`
        : `groupChats/${chatId}`;
    await updateDoc(doc(db, `${base}/messages/${msgId}`), {
      text: editingText,
    });
    setEditingId(null);
    setEditingText("");
  };

  const filteredEmployees = employees.filter((emp) =>
    emp.name.toLowerCase().includes(searchTerm.toLowerCase())
  );
  const filteredGroups = userGroups.filter((grp) =>
    grp.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex flex-col md:flex-row h-[calc(100vh-8rem)] min-h-[500px] bg-slate-50 dark:bg-slate-900 rounded-xl shadow overflow-hidden border border-slate-200 dark:border-slate-700 transition-colors duration-300">
      {/* Sidebar */}
      <div className="w-full md:w-1/4 p-4 border-r bg-white dark:bg-slate-800 dark:border-slate-700 text-slate-800 dark:text-slate-100 overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold">Chats</h2>
        </div>

        <input
          type="text"
          placeholder="Search..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full px-3 py-2 mb-4 border rounded dark:bg-slate-700 dark:border-slate-600 dark:text-white"
        />

        <button
          onClick={() =>
            handleChatSwitch("global", "globalRoom", "Global Chat")
          }
          className={`flex items-center gap-2 w-full py-2 px-3 rounded transition ${
            chatMode === "global"
              ? "bg-brand-50 dark:bg-brand-900/40 text-brand-700 dark:text-brand-300 font-semibold"
              : "hover:bg-slate-100 dark:hover:bg-slate-700"
          }`}
        >
          <Globe className="w-4 h-4" /> Global Chat
          {unreadCounts["globalRoom"] > 0 && (
            <span className="ml-auto w-2 h-2 rounded-full bg-red-600" aria-label="Unread messages" />
          )}
        </button>

        <p className="mt-4 font-medium">Private Chats</p>
        <div className="max-h-48 overflow-y-auto">
          {filteredEmployees.length === 0 ? (
            <p className="text-xs text-slate-400 px-3 py-1">No colleagues found</p>
          ) : (
            filteredEmployees.map((emp) => {
              const pid = [user?.uid, emp.id].sort().join("_");
              return (
                <button
                  key={emp.id}
                  onClick={() => handleChatSwitch("private", pid, emp.name)}
                  className={`flex items-center gap-2 w-full py-2 px-3 rounded transition ${
                    chatMode === "private" && chatId === pid
                      ? "bg-brand-50 dark:bg-brand-900/40 text-brand-700 dark:text-brand-300 font-semibold"
                      : "hover:bg-slate-100 dark:hover:bg-slate-700"
                  }`}
                >
                  <Users className="w-4 h-4" /> {emp.name}
                  {unreadCounts[pid] > 0 && (
                    <span className="ml-auto w-2 h-2 rounded-full bg-red-600" aria-label="Unread messages" />
                  )}
                </button>
              );
            })
          )}
        </div>

        <div className="mt-4 flex items-center justify-between">
          <p className="font-medium">Group Chats</p>
          <button
            type="button"
            onClick={() => setShowGroupModal(true)}
            className="inline-flex items-center gap-1 text-xs bg-brand-600 hover:bg-brand-700 text-white px-2 py-1 rounded"
          >
            <Plus className="w-3 h-3" /> New Group
          </button>
        </div>
        <div className="max-h-48 overflow-y-auto mt-1">
          {filteredGroups.length === 0 ? (
            <p className="text-xs text-slate-400 px-3 py-1">No groups yet</p>
          ) : (
            filteredGroups.map((grp) => (
              <button
                key={grp.id}
                onClick={() => handleChatSwitch("group", grp.id, grp.name)}
                className={`flex items-center gap-2 w-full py-2 px-3 rounded transition ${
                  chatMode === "group" && chatId === grp.id
                    ? "bg-brand-50 dark:bg-brand-900/40 text-brand-700 dark:text-brand-300 font-semibold"
                    : "hover:bg-slate-100 dark:hover:bg-slate-700"
                }`}
              >
                <MessageCircle className="w-4 h-4" /> {grp.name}
                {unreadCounts[grp.id] > 0 && (
                  <span className="ml-auto w-2 h-2 rounded-full bg-red-600" aria-label="Unread messages" />
                )}
              </button>
            ))
          )}
        </div>
      </div>

      {/* Chat pane */}
      <div className="flex-1 p-4 flex flex-col bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100">
        <h2 className="text-xl font-semibold mb-2 text-center animate-fade">
          {activeChatName}
        </h2>
        <div className="flex-1 overflow-y-auto px-2 space-y-1">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`relative p-2 rounded max-w-xs animate-fade ${
                msg.sender === user?.uid
                  ? "ml-auto bg-brand-200 dark:bg-brand-700 text-right"
                  : "mr-auto bg-green-200 dark:bg-green-700 text-left"
              }`}
            >
              <div className="text-sm font-semibold">{msg.senderName}</div>
              {editingId === msg.id ? (
                <>
                  <input
                    value={editingText}
                    onChange={(e) => setEditingText(e.target.value)}
                    className="border rounded px-2 py-1 w-full dark:bg-slate-800 dark:text-white dark:border-slate-600"
                  />
                  <div className="flex gap-2 mt-1">
                    <button
                      onClick={() => updateMessage(msg.id)}
                      className="text-sm text-brand-600"
                    >
                      Save
                    </button>
                    <button
                      onClick={() => {
                        setEditingId(null);
                        setEditingText("");
                      }}
                      className="text-sm text-slate-500"
                    >
                      Cancel
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div>{msg.text}</div>
                  <div className="text-xs text-slate-600 dark:text-slate-400">
                    {formatTimestamp(msg.timestamp)}
                  </div>
                  {msg.sender === user?.uid && (
                    <div className="flex justify-end gap-2 mt-1">
                      <button
                        onClick={() => {
                          setEditingId(msg.id);
                          setEditingText(msg.text);
                        }}
                      >
                        <Edit2 className="w-4 h-4 text-brand-500" />
                      </button>
                      <button onClick={() => deleteMessage(msg.id)}>
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>

        <div className="mt-2 flex gap-2">
          <input
            type="text"
            value={newMsg}
            onChange={(e) => setNewMsg(e.target.value)}
            onKeyDown={(e) =>
              e.key === "Enter" && newMsg.trim() && sendMessage()
            }
            placeholder="Type a message..."
            className="flex-1 border px-3 py-2 rounded shadow dark:bg-slate-800 dark:text-white dark:border-slate-600"
          />
          <button
            onClick={sendMessage}
            className="bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded shadow transition"
          >
            Send
          </button>
        </div>

        {isAdmin && (
          <div className="text-right mt-2">
            <button
              onClick={clearChatHistory}
              className="text-red-600 dark:text-red-400 text-sm underline"
            >
              Clear Chat History
            </button>
          </div>
        )}
      </div>

      {/* Create Group Modal */}
      {showGroupModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xs max-w-md w-full p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                Create Group Chat
              </h3>
              <button
                type="button"
                onClick={() => setShowGroupModal(false)}
                className="text-slate-500 hover:text-slate-700 dark:text-slate-300"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={createGroupChat} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Group Name
                </label>
                <input
                  type="text"
                  required
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  placeholder="e.g. Engineering Sync"
                  className="w-full px-3 py-2 border rounded dark:bg-slate-700 dark:border-slate-600 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Select Members
                </label>
                <div className="max-h-48 overflow-y-auto border rounded p-2 space-y-1 dark:border-slate-600">
                  {employees.length === 0 ? (
                    <p className="text-xs text-slate-400">No other members available</p>
                  ) : (
                    employees.map((emp) => (
                      <label
                        key={emp.id}
                        className="flex items-center gap-2 text-sm text-slate-800 dark:text-slate-200 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={selectedMembers.includes(emp.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedMembers((prev) => [...prev, emp.id]);
                            } else {
                              setSelectedMembers((prev) =>
                                prev.filter((id) => id !== emp.id)
                              );
                            }
                          }}
                        />
                        <span>{emp.name}</span>
                      </label>
                    ))
                  )}
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowGroupModal(false)}
                  className="px-4 py-2 text-sm rounded border dark:border-slate-600 text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingGroup}
                  className="px-4 py-2 text-sm rounded bg-brand-600 hover:bg-brand-700 text-white disabled:opacity-50"
                >
                  {creatingGroup ? "Creating..." : "Create Group"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
