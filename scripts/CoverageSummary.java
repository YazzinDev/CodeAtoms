import java.io.File;
import java.io.IOException;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import javax.xml.parsers.DocumentBuilderFactory;
import javax.xml.parsers.ParserConfigurationException;
import org.w3c.dom.Element;
import org.w3c.dom.NodeList;
import org.xml.sax.SAXException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Prints the backend, frontend and project coverage from the JaCoCo and Vitest reports. */
public class CoverageSummary {
    private static final String ROW = "%-19s %19s %19s %19s%n";

    /** Reads the report paths supplied by the coverageSummary Gradle task. */
    public static void main(String[] args) throws IOException, ParserConfigurationException, SAXException {
        Map<String, Coverage> backend = readBackendCoverage(new File(args[0]));
        JsonNode frontend = new JsonMapper().readTree(new File(args[1])).required("total");

        System.out.println();
        System.out.println("Coverage summary (covered/total)");
        System.out.printf(ROW, "Metric", "Backend", "Frontend", "Project");
        printMetric("Lines", backend.get("LINE"), frontend.required("lines"));
        printMetric("Branches", backend.get("BRANCH"), frontend.required("branches"));
        printMetric("Methods / Functions", backend.get("METHOD"), frontend.required("functions"));
    }

    /** Reads only the report's direct counters to avoid counting packages and classes twice. */
    private static Map<String, Coverage> readBackendCoverage(File report)
            throws ParserConfigurationException, IOException, SAXException {
        // JaCoCo references report.dtd without writing it alongside the XML.
        DocumentBuilderFactory factory = DocumentBuilderFactory.newDefaultInstance();
        factory.setFeature("http://apache.org/xml/features/nonvalidating/load-external-dtd", false);
        Element root = factory.newDocumentBuilder().parse(report).getDocumentElement();
        NodeList children = root.getChildNodes();
        Map<String, Coverage> counters = new HashMap<>();
        for (int index = 0; index < children.getLength(); index++) {
            if (children.item(index) instanceof Element counter
                    && counter.getTagName().equals("counter")) {
                int covered = Integer.parseInt(counter.getAttribute("covered"));
                int missed = Integer.parseInt(counter.getAttribute("missed"));
                counters.put(counter.getAttribute("type"), new Coverage(covered, covered + missed));
            }
        }
        return counters;
    }

    /** Combines counts before rounding so each measured item has equal weight. */
    private static void printMetric(String label, Coverage backend, JsonNode metric) {
        Coverage frontend = new Coverage(
                metric.required("covered").intValue(), metric.required("total").intValue());
        Coverage project = new Coverage(backend.covered() + frontend.covered(), backend.total() + frontend.total());
        System.out.printf(ROW, label, backend, frontend, project);
    }

    private record Coverage(int covered, int total) {
        /** Formats a percentage and its counts, or n/a for an empty metric. */
        @Override
        public String toString() {
            if (total == 0) {
                return "n/a";
            }
            return String.format(Locale.ROOT, "%.2f%% (%d/%d)", 100.0 * covered / total, covered, total);
        }
    }
}
