# Licenses and third-party notices

The root [MIT License](LICENSE) applies to original Compiler Explorer project
code and documentation unless a file or subtree has its own license or is
identified below as third-party material. A repository-level MIT license does
not relicense third-party files included in this repository.

## Nand2Tetris desktop tools

- Location: `backend/src/main/resources/nand2tetris-tools/`
- Staged backend distribution: `nand2tetris-tools/` beside the backend JAR
- Authors: Noam Nisan and Shimon Schocken
- Source: [Nand2Tetris software package](https://www.nand2tetris.org/software)
- License: [CC BY-NC-SA 3.0 Unported](https://creativecommons.org/licenses/by-nc-sa/3.0/), as stated on the [official license page](https://www.nand2tetris.org/license)
- Included items: VM emulator, CPU emulator, supporting JAR files, built-in VM code and chips.
- The root MIT license does not apply to these assets. Distribution is subject to the license's attribution, noncommercial, and share-alike terms.

## Official Nand2Tetris Project 11 test programs

- Location: `backend/src/test/resources/nand2tetris-project11/`
- Copyright and license: MIT, with attribution in that directory's `LICENSE` file. The root license does not apply to these fixtures.

## OS template license

- Location: `backend/src/main/resources/os/TEMPLATE-LICENSE`
- This file contains the MIT license and upstream attribution for the Project 12 templates. Project-authored OS implementation files are covered by the root MIT license unless an individual file states otherwise.

## Frontend dependencies

- The Vite build collects bundled package names, versions, license identifiers and available license texts in `dist/licenses/dependencies.md`.
- The file is served at `/licenses/dependencies.md` with the built application.
- `@uiw/react-codemirror` and `@uiw/codemirror-extensions-basic-setup` 4.25.12 omit the license text from their npm packages. Their shared MIT license is stored in `frontend/licenses/uiw-react-codemirror.txt`. The build inserts this text into their entries in `/licenses/dependencies.md`.
- Source for the supplementary license: https://github.com/uiwjs/react-codemirror/blob/v4.25.12/LICENSE

## JetBrains Mono

- Package: `@fontsource/jetbrains-mono`
- Use: locally bundled code-viewer fonts
- License: SIL Open Font License 1.1. Vite includes the full text from the installed font package in `/licenses/dependencies.md` during the build.

