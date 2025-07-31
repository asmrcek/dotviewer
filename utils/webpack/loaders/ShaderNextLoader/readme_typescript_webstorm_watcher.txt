
---
How to be able write webpack loader in TypeScript and consume it from Webpack
---

Motivation: We want to write webpack loader in TypeScript, but Webpack cannot
consume TypeScript code. So we need it to be in JavaScript. But we don't want to
create separate build (transpilation) step for the loader.  So, we'll let
the WebStorm handle it.

How to do that:
- (write loader code normally in TypeScript)
- create tsconfig.json in the loader directory:

{
  "compilerOptions": {
    "outDir": "./",
    "module": "commonjs",
    "target": "es6",
    "esModuleInterop": true,
    "allowJs": true
  },
  "include": [ "*.ts" ],
  "types":
  [
    "node"
  ],
  "exclude": [
    "node_modules"
  ]
}

- (note: maybe some of these options are not needed, dunno but it works like this)
- (note2: you should probably have @types/node installed locally, install it if you don't have it)
- (note3: if TS compiler complains about some line and you want to shut it up, just drop @ts-ignore above that line)

- copy tsc.cmd from the global node folder (the directory is something like "C:\Users\antonin\AppData\Roaming\npm") to the loader folder
- (if you don't have tsc npm package installed locally in your project, do that now, but you probably have it)
- edit tsc.cmd such that paths to tsc in it point to your project's node_modules:

// this is original content of tsc.cmd:
@IF EXIST "%~dp0\node.exe" (
  "%~dp0\node.exe"  "%~dp0\node_modules\typescript\bin\tsc" %*
) ELSE (
  @SETLOCAL
  @SET PATHEXT=%PATHEXT:;.JS;=;%
  node  "%~dp0\node_modules\typescript\bin\tsc" %*
)

// modify it like this (assuming your project root is e.g. C:\project, and loader folder is e.g. C:\project\utils\webpack\loaders\ShaderNextLoader)
// by the way, the ~dp0 thing is probably something like current directory (i.e. loader folder), dunno
@IF EXIST "%~dp0\node.exe" (
  "%~dp0\node.exe"  "%~dp0\..\..\..\..\node_modules\typescript\bin\tsc" %*
) ELSE (
  @SETLOCAL
  @SET PATHEXT=%PATHEXT:;.JS;=;%
  node  "%~dp0\..\..\..\..\node_modules\typescript\bin\tsc" %*
)

- with main loader file opened in WebStorm, setup file watcher in WebStorm for the main loader typescript file like this:
 - File type: TypeScript
 - Scope: Current File (this suffices, but it's better if you create a custom scope and add the entire loader directory into it)
 - Program: (insert absolute path to tsc.cmd in the loader directory)
 - Arguments: --build $FileDir$\tsconfig.json

That's all. Whenever you make change in your loader typescript, WebStorm compiles it automatically to JS file. You can then use the JS file in Webpack as a loader.
