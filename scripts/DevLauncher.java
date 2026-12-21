import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.ConnectException;
import java.net.HttpURLConnection;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Properties;

/** Starts and stops the local REST or browser explorer from the repository root. */
public class DevLauncher {
    private static final boolean WINDOWS = System.getProperty("os.name").startsWith("Windows");
    private static final String HOST = "127.0.0.1";
    private static final String JAVA =
            Path.of(System.getProperty("java.home"), "bin", "java").toString();
    private static final String NPM = WINDOWS ? "npm.cmd" : "npm";
    private static final Service BACKEND =
            new Service("backend", 8080, "/v3/api-docs", List.of(JAVA, "-jar", "build/libs/compiler-rest.jar"));

    private final boolean browserMode;
    private final List<Service> services;
    private final Path runtimeDirectory;
    private final Path processFile;

    /** Keeps each mode's processes and logs separate so both modes can run at once. */
    private DevLauncher(boolean browserMode) {
        this.browserMode = browserMode;
        Service frontend = frontendService(browserMode);
        services = browserMode ? List.of(frontend) : List.of(BACKEND, frontend);
        runtimeDirectory = Path.of(browserMode ? ".run/browser" : ".run").toAbsolutePath();
        processFile = runtimeDirectory.resolve("processes.properties");
    }

    /** Runs the development action selected by Make. */
    public static void main(String[] args) {
        if (args.length != 1
                || !List.of("start", "stop", "start-browser", "stop-browser").contains(args[0])) {
            System.err.println("Usage: java scripts/DevLauncher.java start|stop|start-browser|stop-browser");
            System.exit(2);
        }

        DevLauncher launcher = new DevLauncher(args[0].endsWith("-browser"));
        try {
            if (args[0].startsWith("stop")) {
                launcher.stop(launcher.runningProcesses());
                System.out.println("Compiler Explorer stopped.");
            } else {
                launcher.start();
                launcher.showUrls();
            }
        } catch (IOException | InterruptedException error) {
            System.err.println(error.getMessage());
            System.exit(1);
        }
    }

    /** Selects the Vite port, transport and readiness URL. */
    private static Service frontendService(boolean browserMode) {
        int port = browserMode ? 5174 : 5173;
        List<String> command = new ArrayList<>(
                List.of(NPM, "run", "dev", "--", "--host", HOST, "--port", Integer.toString(port), "--strictPort"));
        if (browserMode) {
            command.addAll(List.of("--mode", "browser"));
        }
        return new Service("frontend", port, browserMode ? "/compiler-browser.jar" : "/", command);
    }

    /** Reuses a healthy instance and cleans up partially started services on failure. */
    private void start() throws IOException, InterruptedException {
        List<ProcessHandle> running = runningProcesses();
        if (running.size() == services.size() && services.stream().allMatch(Service::isReady)) {
            System.out.println("Compiler Explorer is already started.");
            return;
        }

        stop(running);
        prepareServices();
        Files.createDirectories(runtimeDirectory);
        List<ProcessHandle> started = new ArrayList<>();
        try {
            for (Service service : services) {
                started.add(service.launch(runtimeDirectory));
                saveProcesses(started);
            }
            waitForServices(started);
        } catch (IOException | InterruptedException error) {
            stop(started);
            throw error;
        }
        System.out.println("Compiler Explorer is ready.");
    }

    /** Checks all ports before installing dependencies or building the selected compiler. */
    private void prepareServices() throws IOException, InterruptedException {
        for (Service service : services) {
            service.checkPort();
        }

        if (!Files.isDirectory(Path.of("frontend", "node_modules"))) {
            run("frontend", List.of(NPM, "ci"));
        }

        String task = browserMode ? "stageBrowserBackend" : "restJar";
        List<String> buildCommand = WINDOWS
                ? List.of("cmd.exe", "/d", "/c", "gradlew.bat", task, "--console=plain")
                : List.of("sh", "./gradlew", task, "--console=plain");
        run("backend", buildCommand);
    }

    /** Runs a build command in its project directory and forwards its output to Make. */
    private static void run(String directory, List<String> command) throws IOException, InterruptedException {
        Process build = new ProcessBuilder(command)
                .directory(new File(directory))
                .inheritIO()
                .start();
        if (build.waitFor() != 0) {
            throw new IOException("Command failed: " + String.join(" ", command));
        }
    }

    /** Waits for the HTTP endpoints while checking for early process exits. */
    private void waitForServices(List<ProcessHandle> started) throws IOException, InterruptedException {
        long deadline = System.nanoTime() + Duration.ofMinutes(10).toNanos();
        while (System.nanoTime() < deadline) {
            if (!started.stream().allMatch(ProcessHandle::isAlive)) {
                throw new IOException("A service exited during startup. See logs in " + runtimeDirectory);
            }
            if (services.stream().allMatch(Service::isReady)) {
                return;
            }
            Thread.sleep(500);
        }
        throw new IOException("Startup timed out. See logs in " + runtimeDirectory);
    }

    /** Records each process ID with its start time to distinguish reused IDs. */
    private void saveProcesses(List<ProcessHandle> started) throws IOException {
        Properties processes = new Properties();
        for (ProcessHandle process : started) {
            Instant start = process.info()
                    .startInstant()
                    .orElseThrow(
                            () -> new IOException("Cannot read service start time. See logs in " + runtimeDirectory));
            processes.setProperty(Long.toString(process.pid()), Long.toString(start.toEpochMilli()));
        }
        try (OutputStream output = Files.newOutputStream(processFile)) {
            processes.store(output, "Process ID = start time in milliseconds since the Unix epoch");
        }
    }

    /** Returns only processes whose recorded start times still match. */
    private List<ProcessHandle> runningProcesses() throws IOException {
        if (!Files.exists(processFile)) {
            return List.of();
        }

        Properties processes = new Properties();
        try (InputStream input = Files.newInputStream(processFile)) {
            processes.load(input);
        }

        List<ProcessHandle> running = new ArrayList<>();
        for (String id : processes.stringPropertyNames()) {
            Instant start = Instant.ofEpochMilli(Long.parseLong(processes.getProperty(id)));
            ProcessHandle.of(Long.parseLong(id))
                    .filter(process ->
                            process.info().startInstant().filter(start::equals).isPresent())
                    .ifPresent(running::add);
        }
        return running;
    }

    /** Stops each service with its children, including the Vite process started by npm. */
    private void stop(List<ProcessHandle> processes) throws IOException, InterruptedException {
        for (ProcessHandle process : processes) {
            if (process.isAlive()) {
                stopTree(process);
            }
        }
        Files.deleteIfExists(processFile);
    }

    /** Targets the Windows process tree or the Linux process group created by setsid. */
    private static void stopTree(ProcessHandle process) throws IOException, InterruptedException {
        String id = Long.toString(process.pid());
        List<String> command =
                WINDOWS ? List.of("taskkill.exe", "/PID", id, "/T", "/F") : List.of("kill", "-TERM", "--", "-" + id);
        Process shutdown = new ProcessBuilder(command)
                .redirectOutput(ProcessBuilder.Redirect.DISCARD)
                .redirectError(ProcessBuilder.Redirect.INHERIT)
                .start();
        if (shutdown.waitFor() != 0 && process.isAlive()) {
            throw new IOException("Could not stop service " + id);
        }
    }

    /** Prints the local endpoints and the stop command for this mode. */
    private void showUrls() {
        if (browserMode) {
            System.out.println("Compiler Explorer (browser backend): http://127.0.0.1:5174");
        } else {
            System.out.println("Compiler Explorer: http://127.0.0.1:5173");
            System.out.println("Spring backend:    http://127.0.0.1:8080");
            System.out.println("API documentation: http://127.0.0.1:8080/swagger-ui.html");
        }
        System.out.println("Logs:              " + runtimeDirectory);
        System.out.println("Stop with:         make " + (browserMode ? "stop-browser" : "stop-rest"));
    }

    /** A local service with its working directory, startup command and readiness endpoint. */
    private record Service(String name, int port, String path, List<String> command) {
        /** Fails before startup if another server is listening on this port. */
        void checkPort() throws IOException {
            try (Socket probe = new Socket()) {
                probe.connect(new InetSocketAddress(HOST, port), 250);
            } catch (ConnectException available) {
                return;
            }
            throw new IOException(
                    "Port " + port + " is already in use. Stop that server before starting the explorer.");
        }

        /** Starts an independent service with separate output and error logs. */
        ProcessHandle launch(Path directory) throws IOException {
            System.out.println("Starting " + name + "...");
            List<String> launchCommand = new ArrayList<>();
            if (!WINDOWS) {
                launchCommand.add("setsid");
            }
            launchCommand.addAll(command);
            return new ProcessBuilder(launchCommand)
                    .directory(new File(name))
                    .redirectInput(new File(WINDOWS ? "NUL" : "/dev/null"))
                    .redirectOutput(directory.resolve(name + ".log").toFile())
                    .redirectError(directory.resolve(name + ".error.log").toFile())
                    .start()
                    .toHandle();
        }

        /** Checks the service endpoint with bounded connection and read times. */
        boolean isReady() {
            try {
                URI endpoint = URI.create("http://" + HOST + ":" + port + path);
                HttpURLConnection connection =
                        (HttpURLConnection) endpoint.toURL().openConnection();
                connection.setConnectTimeout(2000);
                connection.setReadTimeout(2000);
                try {
                    return connection.getResponseCode() == 200 && (!path.endsWith(".jar") || servesJar(connection));
                } finally {
                    connection.disconnect();
                }
            } catch (IOException unavailable) {
                return false;
            }
        }

        /** Checks the ZIP signature because Vite can serve index.html for a missing browser JAR. */
        private boolean servesJar(HttpURLConnection connection) throws IOException {
            try (InputStream response = connection.getInputStream()) {
                return Arrays.equals(response.readNBytes(4), new byte[] {'P', 'K', 3, 4});
            }
        }
    }
}
