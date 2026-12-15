import { spawn } from "child_process";
import path from "path";

export interface GenerateBannerOptions {
  title: string;
  discount?: string;
  subtitle?: string;
  code?: string;
  slug?: string;
}

const FALLBACK_BANNER_URL = "/brand/gm-official-lockup.png";
const MAX_BUFFER_BYTES = 64 * 1024;
const GENERATION_TIMEOUT_MS = 10_000;

export async function generateOfferBanner(options: GenerateBannerOptions): Promise<string> {
  return new Promise((resolve) => {
    const scriptPath = path.join(process.cwd(), "scripts/generate_banner.py");
    const payload = JSON.stringify({
      title: options.title.slice(0, 120),
      discount: options.discount?.slice(0, 80),
      subtitle: options.subtitle?.slice(0, 160),
      code: options.code?.slice(0, 40),
      slug: options.slug?.slice(0, 60),
    });

    const child = spawn("python3", [scriptPath, payload], {
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    let settled = false;

    const finish = (url: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(url);
    };

    const timer = setTimeout(() => {
      try {
        child.kill("SIGKILL");
      } catch {
        // ignore kill errors
      }
      console.error("Banner generation timed out after 10s");
      finish(FALLBACK_BANNER_URL);
    }, GENERATION_TIMEOUT_MS);

    child.stdout.on("data", (chunk) => {
      if (stdout.length < MAX_BUFFER_BYTES) {
        stdout += chunk.toString().slice(0, MAX_BUFFER_BYTES - stdout.length);
      }
    });

    child.stderr.on("data", (chunk) => {
      if (stderr.length < MAX_BUFFER_BYTES) {
        stderr += chunk.toString().slice(0, MAX_BUFFER_BYTES - stderr.length);
      }
    });

    child.on("close", (code) => {
      if (code !== 0) {
        console.error("Banner generation error:", stderr);
        return finish(FALLBACK_BANNER_URL);
      }

      try {
        const parsed = JSON.parse(stdout.trim());
        if (
          parsed.ok &&
          typeof parsed.url === "string" &&
          parsed.url.startsWith("/uploads/banners/") &&
          !parsed.url.includes("..")
        ) {
          finish(parsed.url);
        } else {
          finish(FALLBACK_BANNER_URL);
        }
      } catch (err) {
        console.error("Failed to parse banner generation result:", err);
        finish(FALLBACK_BANNER_URL);
      }
    });

    child.on("error", (err) => {
      console.error("Banner generation child process error:", err);
      finish(FALLBACK_BANNER_URL);
    });
  });
}

