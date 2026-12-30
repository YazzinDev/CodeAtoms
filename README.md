<a id="readme-top"></a>

<div align="center">
  <h1>
    <img src=".github/images/code-atoms.svg" alt="CodeAtoms" width="212" height="212">
  </h1>

  <p>An interactive compiler explorer for tracing multi-stage compilation and optimization processes</p>

![Build passing][build-shield]
![Tests passing][tests-shield]
![Coverage 94.11%][coverage-shield]
![WCAG AAA Target][wcag-shield]

  <p>
    <a href="https://yazzindev.github.io/CodeAtoms/"><strong>Try it out</strong></a>
    &middot;
    <a href="#getting-started">Setup</a>
    &middot;
    <a href="#academic-background">Bachelor's Thesis</a>
  </p>
</div>

CodeAtoms shows source code, syntax trees and generated instructions side by side.
Select an expression to see which instructions it produces, or start with an
instruction and trace it back to the source.

[![CodeAtoms highlights the same addition in the source code, syntax tree and generated instructions][screenshot]][app]

## Features

- **Trace code fragments.** CodeAtoms highlights direct matches across compiler stages. When there's no direct match, it outlines the surrounding context.
- **Configurable optimizations.** Choose rules under **Optimizations** and select **Apply** to recompile. Compare the code and syntax tree before and after each step in a designated optimization comparison view.
- **Custom VM-to-Hack mappings.** Write or import your own translations for Nand2Tetris VM commands. Once all mappings pass validation, you can explore Hack assembly and binary code. No spoilers :)
- **Full keyboard support.** Navigate between views, select fragments and step through optimizations using only the keyboard.
- **Screen reader support.** Hear which fragments match your selection and which ones an optimization adds or removes.

## Supported Compilers

Start with a built-in [example][examples] or open your own source files.

| Compiler | Input | Compilation stages |
| --- | --- | --- |
| Jack | One or more `.jack` files | Jack → abstract syntax tree → VM code → Hack assembly → 16-bit binary |
| Pascal (subset) | One `.pas` file | Pascal → parse tree → Jasmin assembly for the Java Virtual Machine |

Optimization controls and custom mappings are currently available for Jack.

## Getting Started

### Prerequisites

- Windows or Linux with Git and GNU Make
- JDK 21 or later
- Node.js with npm (`>=22.12 <23`, `24.x` or `>=26`)
- A web browser and internet access to download dependencies

### Installation

```sh
git clone https://github.com/YazzinDev/CodeAtoms.git
cd CodeAtoms
make setup
```

### Running the application

Run `make start` from the repository root to use the default browser mode.
Use `make start-rest` to run the compiler on a local Spring REST server.

| Mode | Start | Open | Stop |
| --- | --- | --- | --- |
| Browser (default) | `make start` | [127.0.0.1:5174](http://127.0.0.1:5174/) | `make stop` |
| Spring REST server | `make start-rest` | [127.0.0.1:5173](http://127.0.0.1:5173/) | `make stop-rest` |

Browser mode downloads [CheerpJ](https://cheerpj.com/) at startup to run the
compiler in a [web worker][worker].
In REST mode, you can explore the local API in [Swagger UI](http://127.0.0.1:8080/swagger-ui.html).

## Architecture

The backend records how a compiler transforms code fragments at each stage.
The resulting [compilation trace][trace] contains the program representations,
the relationships between their fragments and any optimization steps.

The frontend [follows these relationships][traversal] in either direction to
find matching fragments.

Both the backend and the frontend follow Jeffrey Palermo's
[Onion Architecture][onion-architecture]. The frontend uses Brad Frost's
[Atomic Design][atomic-design] to organize its [UI components][components].

## Academic Background

I built CodeAtoms for my bachelor's thesis in computer science at Heinrich Heine
University Düsseldorf.

> *An interactive compiler explorer for tracing multi-stage compilation and optimization processes using Jack as an example*<br>
> [Yassin Kuczma](https://github.com/YazzinDev)

## License

The [MIT License](LICENSE) covers the original code and documentation unless
otherwise stated. The [combined app][sources] is licensed under
[GPL-3.0-only](backend/licenses/GPL-3.0.txt).

See the [third-party notices](THIRD_PARTY_NOTICES.md) for details.

## Acknowledgements

- [Nand2Tetris](https://www.nand2tetris.org/) by Noam Nisan and Shimon Schocken provides the Jack language, VM specification and Hack architecture.
- [Best-README-Template](https://github.com/othneildrew/Best-README-Template) by Othneil Drew inspired this README.

<p align="right"><a href="#readme-top">Back to top</a></p>

[app]: https://yazzindev.github.io/CodeAtoms/
[sources]: https://yazzindev.github.io/CodeAtoms/licenses/nand2tetris/sources.zip
[screenshot]: .github/images/add-one.png
[examples]: frontend/src/infrastructure/examples/sources/
[trace]: backend/src/main/java/dev/yazzin/backend/shared/domain/model/trace/CompilationTrace.java
[worker]: frontend/src/infrastructure/browser/compiler-worker.js
[traversal]: frontend/src/domain/services/GraphTraversal.ts
[onion-architecture]: https://jeffreypalermo.com/2008/07/the-onion-architecture-part-1/
[atomic-design]: https://atomicdesign.bradfrost.com/chapter-2/
[components]: frontend/src/presentation/components/
[build-shield]: https://img.shields.io/badge/Build-passing-27854F
[tests-shield]: https://img.shields.io/badge/Tests-passing-27854F
[coverage-shield]: https://img.shields.io/badge/Coverage-94.11%25-006AB3
[wcag-shield]: https://img.shields.io/badge/WCAG-AAA%20Target-006AB3
