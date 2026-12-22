# Licenses and third-party notices

CodeAtoms as a whole is distributed under [GPL-3.0-only](backend/licenses/GPL-3.0.txt).
The original project code and documentation are available under the
[MIT License](LICENSE) unless otherwise stated. Third-party materials retain
their own licenses and copyright notices.

## Third-party components

The Nand2Tetris materials accompany *The Elements of Computing Systems* by
Noam Nisan and Shimon Schocken.

| Component | License | Source and notices |
|---|---|---|
| Nand2Tetris CPU and VM emulators | [GPL-2.0-or-later](backend/src/main/emulator/nand2tetris/LICENSE.txt) | [Simulator, revision 327b7e4](https://github.com/nand2tetris/nand2tetris_simulator/tree/327b7e4337b31efb815e1c1e3913c0efd299bcf2) and [attribution](backend/src/main/emulator/NOTICE.txt) |
| Nand2Tetris desktop JackCompiler (tests only) | [CC-BY-NC-SA-3.0][cc] | [Desktop software][software] and [tool terms][terms] |
| Nand2Tetris Project 6 assembly programs | [CC-BY-NC-SA-3.0][cc] | [Project 6](https://www.nand2tetris.org/project06) and [terms][terms] |
| Nand2Tetris Project 11 test programs | [MIT](backend/src/test/resources/nand2tetris-project11/LICENSE) | [Project 11](https://www.nand2tetris.org/project11) |
| Nand2Tetris Project 12 test programs | [CC-BY-NC-SA-3.0][cc] | [Software package 2.7][software] and [terms][terms] |
| Nand2Tetris OS templates | [MIT](backend/src/main/resources/os/TEMPLATE-LICENSE) | [Project 12](https://www.nand2tetris.org/project12) |
| Spring | [Apache-2.0][apache] | [Spring](https://spring.io/) |
| Jackson | [Apache-2.0][apache] | [FasterXML](https://github.com/FasterXML/jackson) |
| JetBrains Mono | [OFL-1.1][dependencies] | [JetBrains](https://www.jetbrains.com/lp/mono/) |
| `@uiw/react-codemirror` and `@uiw/codemirror-extensions-basic-setup` (4.25.12) | [MIT](frontend/licenses/uiw-react-codemirror.txt) | [uiw](https://github.com/uiwjs/react-codemirror/blob/v4.25.12/LICENSE) |
| CheerpJ browser runtime | [License terms](https://cheerpj.com/docs/licensing) | Leaning Technologies |

## License texts and corresponding source

The [docs/licenses](docs/licenses/) directory contains the browser app's
[license files](docs/licenses/nand2tetris/), [frontend dependency notices][dependencies]
and [source archive](docs/licenses/nand2tetris/sources.zip).

The REST distribution includes the license files and source archive in
`licenses/nand2tetris/` and serves them at `/api/licenses/nand2tetris/`.

[apache]: backend/licenses/Apache-2.0.txt
[cc]: https://creativecommons.org/licenses/by-nc-sa/3.0/
[dependencies]: docs/licenses/dependencies.md
[software]: https://www.nand2tetris.org/software
[terms]: https://www.nand2tetris.org/license
