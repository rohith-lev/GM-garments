import { spawn } from "child_process";
import path from "path";

export interface GenerateBannerOptions {
  title: string;
  discount?: string;
  subtitle?: string;
  code?: string;
  slug?: string;
}

export async function generateOfferBanner(options: GenerateBannerOptions): Promise<string> {
  return new Promise((resolve, reject) => {
    const scriptPath = path.join(process.cwd(), "scripts/generate_banner.py");
    const payload = JSON.stringify(options);

    const child = spawn("python3", [scriptPath, payload]);

    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("close", (code) => {
      if (code !== 0) {
        // Fallback to static brand preview if python script encounters unexpected error
        console.error("Banner generation error:", stderr);
        return resolve("/brand/gm-official-lockup.png");
      }

      try {
        const parsed = JSON.parse(stdout.trim());
        if (parsed.ok && parsed.url) {
          resolve(parsed.url);
        } else {
          resolve("/brand/gm-official-lockup.png");
        }
      } catch (err) {
        console.error("Failed to parse banner generation result:", err, stdout);
        resolve("/brand/gm-official-lockup.png");
      }
    });

    child.on("error", (err) => {
      console.error("Banner generation child process error:", err);
      resolve("/brand/gm-official-lockup.png");
    });
  });
}

