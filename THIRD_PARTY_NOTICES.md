# Licenses and third-party notices

## Project licensing

The original project code and documentation are licensed under the [MIT License](LICENSE), unless otherwise stated.

The combined backend distribution is licensed as a whole under [GPL-3.0-only](backend/licenses/GPL-3.0.txt). The original project code remains available under MIT.

Third-party materials retain their respective licenses and copyright notices. License identifiers used in this document follow the [SPDX License List](https://spdx.org/licenses/).

## Third-party components

| Component | Source | SPDX license identifier | License and notices |
|---|---|---|---|
| Nand2Tetris CPU and VM emulators | [Simulator, revision 327b7e4](https://github.com/nand2tetris/nand2tetris_simulator/tree/327b7e4337b31efb815e1c1e3913c0efd299bcf2) | `GPL-2.0-or-later` | [License](backend/src/main/emulator/nand2tetris/LICENSE.txt) and original source notices |
| Nand2Tetris Project 11 test programs | Nand2Tetris | `MIT` | [License and attribution](backend/src/test/resources/nand2tetris-project11/LICENSE) |
| Nand2Tetris Project 12 test programs | [Nand2Tetris software package 2.7](https://www.nand2tetris.org/software) | `CC-BY-NC-SA-3.0` | [License](https://creativecommons.org/licenses/by-nc-sa/3.0/) and [upstream notices](https://www.nand2tetris.org/license) |
| Nand2Tetris OS templates | Nand2Tetris | `MIT` | [License and attribution](backend/src/main/resources/os/TEMPLATE-LICENSE) |
| Spring | [spring.io](https://spring.io/) | `Apache-2.0` | [License](backend/licenses/Apache-2.0.txt) and bundled notices |
| Jackson | [FasterXML/jackson](https://github.com/FasterXML/jackson) | `Apache-2.0` | [License](backend/licenses/Apache-2.0.txt) and bundled notices |
| JetBrains Mono | [JetBrains](https://www.jetbrains.com/lp/mono/) | `OFL-1.1` | Included in frontend dependency notices |

The Nand2Tetris materials originate from the software accompanying *The Elements of Computing Systems* by Noam Nisan and Shimon Schocken. The Project 12 `Main.vm` files were generated from the supplied Jack programs using the accompanying Jack compiler and are distributed under the same license.

Original OS implementations are licensed under MIT, subject to applicable third-party license terms.

## Dependency notices

Frontend dependency names, versions, license identifiers and available license texts are included in the generated [dependency notices](/licenses/dependencies.md).

Supplementary license texts for `@uiw/react-codemirror` and `@uiw/codemirror-extensions-basic-setup`, version 4.25.12, are provided in [`frontend/licenses/uiw-react-codemirror.txt`](frontend/licenses/uiw-react-codemirror.txt), obtained from the [upstream repository](https://github.com/uiwjs/react-codemirror/blob/v4.25.12/LICENSE).

Backend dependencies retain their respective copyright, license and applicable notice files.

## License texts and corresponding source

The backend distribution includes the following materials in `licenses/nand2tetris/`:

- [GPL-3.0](/api/licenses/nand2tetris/GPL-3.0.txt)
- [GPL-2.0](/api/licenses/nand2tetris/LICENSE.txt)
- [Apache-2.0](/api/licenses/nand2tetris/Apache-2.0.txt)
- [MIT](/api/licenses/nand2tetris/PROJECT-LICENSE.txt)
- [Third-party notices](/api/licenses/nand2tetris/NOTICE.txt)
- [Corresponding source code and build scripts](/api/licenses/nand2tetris/sources.zip)

The corresponding source code is provided without additional charge under the applicable license terms.