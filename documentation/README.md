# ENKONIX EMS Product & Technical Documentation

This directory contains the complete LaTeX source and genuine live-captured screenshots for the **ENKONIX Employee Management System (EMS)**.

## Structure
- `main.tex`: Master A4 LaTeX document.
- `references.bib`: BibTeX references.
- `chapters/`: Modular chapter files (`ch01_introduction.tex` through `ch14_conclusion.tex` and `appendices.tex`).
- `images/`: Genuine screenshots captured from the live running application via Playwright.

## Compilation Instructions
Ensure a LaTeX distribution (e.g., MiKTeX or TeX Live) with `pdflatex` and `bibtex` is installed, then run from the `documentation/` directory:

```powershell
cd documentation
pdflatex -interaction=nonstopmode -jobname=main_out main.tex
bibtex main_out
pdflatex -interaction=nonstopmode -jobname=main_out main.tex
pdflatex -interaction=nonstopmode -jobname=main_out main.tex
Copy-Item main_out.pdf ..\documentation.pdf -Force
```
