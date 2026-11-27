/* global cheerpjInit, cheerpjRunLibrary, importScripts */
let annotationLookupFailure;
const browserCompilerReady = startBrowserCompiler();
// Keep preload failures for the first request, which reports them to the explorer.
browserCompilerReady.catch(() => {});

/**
 * Runs one worker request after Spring has started.
 * @param {MessageEvent<import("./BrowserCompilerClient").CompilerWorkerMessage>} requestEvent
 */
self.onmessage = async (requestEvent) => {
  if (annotationLookupFailure) {
    self.postMessage({ error: annotationLookupFailure });
    return;
  }
  try {
    const browserCompiler = await browserCompilerReady;
    const { operation, body } = requestEvent.data;
    const reply = await browserCompiler.execute(operation, body);
    self.postMessage({ status: await reply.status(), body: await reply.body() });
  } catch (runtimeError) {
    const message = await runtimeErrorMessage(runtimeError);
    self.postMessage({ error: "Browser compiler: " + message });
  }
};

/** Starts Spring and returns the Java entry point for worker requests. */
async function startBrowserCompiler() {
  const javaLibrary = await loadCompilerLibrary();
  const applicationContext = await startSpringBackend(javaLibrary);
  return applicationContext.getBean("browserCompilerController");
}

/** Loads the browser distribution into a headless Java 21 runtime. */
async function loadCompilerLibrary() {
  importScripts("https://cjrtnc.leaningtech.com/5.0/loader.js");

  let classFileTypeAnnotations;
  await cheerpjInit({
    version: 21,
    javaProperties: ["java.awt.headless=true"],
    natives: {
      // Hibernate Validator needs type annotations on both fields and executables.
      Java_java_lang_reflect_Field_getTypeAnnotationBytes0: typeAnnotationHook(
        async (className, field) =>
          classFileTypeAnnotations.forField(className, await field.getName()),
      ),
      Java_java_lang_reflect_Executable_getTypeAnnotationBytes0: typeAnnotationHook(
        async (className, executable) =>
          classFileTypeAnnotations.forExecutable(className, await executable.toString()),
      ),
    },
  });
  const compilerJar = new URL("compiler-browser.jar", self.location.href);
  const javaLibrary = await cheerpjRunLibrary("/app" + compilerJar.pathname);
  classFileTypeAnnotations =
    await javaLibrary.dev.yazzin.backend.shared.infrastructure.cheerpj.ClassFileTypeAnnotations;
  return javaLibrary;
}

/** Reports a failed native callback even if CheerpJ stops the calling Java thread. */
function typeAnnotationHook(readAnnotations) {
  return async (_library, member) => {
    try {
      const declaringClass = await member.getDeclaringClass();
      return await readAnnotations(await declaringClass.getName(), member);
    } catch (error) {
      annotationLookupFailure = "Browser compiler: " + (await runtimeErrorMessage(error));
      self.postMessage({ error: annotationLookupFailure });
      throw error;
    }
  };
}

/** Starts the regular backend in the worker without opening an HTTP port. */
async function startSpringBackend(javaLibrary) {
  const Thread = await javaLibrary.java.lang.Thread;
  const workerThread = await Thread.currentThread();
  const classLoader = await workerThread.getContextClassLoader();
  const backendApplicationClass = await classLoader.loadClass(
    "dev.yazzin.backend.BackendApplication",
  );
  const SpringApplication = await javaLibrary.org.springframework.boot.SpringApplication;
  return SpringApplication.run(backendApplicationClass, [
    "--spring.main.web-application-type=none",
    "--compiler.browser.enabled=true",
    // Jackson reads the record fields exposed by CheerpJ when serializing compiler responses.
    "--spring.jackson.visibility.field=any",
  ]);
}

/** Reads an error message from JavaScript or a CheerpJ exception proxy. */
async function runtimeErrorMessage(runtimeError) {
  try {
    return typeof runtimeError === "string" ? runtimeError : await runtimeError.toString();
  } catch {
    return "Java execution failed.";
  }
}
