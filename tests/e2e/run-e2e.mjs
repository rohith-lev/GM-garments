import { spawn } from "node:child_process";
import http from "node:http";

const PORT = process.env.PORT || 3100;
const HOST = "127.0.0.1";
const BASE_URL = `http://${HOST}:${PORT}`;

function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve();
      });
      req.on("error", () => {
        if (Date.now() - start > timeoutMs) {
          reject(new Error(`Timeout waiting for server at ${url}`));
        } else {
          setTimeout(check, 300);
        }
      });
    };
    check();
  });
}

async function main() {
  console.log(`--> Starting Next.js dev server on ${BASE_URL}...`);
  const { NODE_ENV: _ignoredNodeEnv, ...cleanEnv } = process.env;
  const server = spawn("pnpm", ["next", "dev", "-H", HOST, "-p", String(PORT)], {
    stdio: "inherit",
    env: { ...cleanEnv, PORT: String(PORT), NEXT_PUBLIC_APP_URL: BASE_URL },
  });

  const cleanup = () => {
    if (server && !server.killed) {
      server.kill("SIGTERM");
    }
  };

  process.on("SIGINT", cleanup);
  process.on("SIGTERM", cleanup);
  process.on("exit", cleanup);

  try {
    await waitForServer(BASE_URL, 45000);
    console.log(`--> Server is live at ${BASE_URL}. Running tests...`);

    const testProc = spawn(
      "pnpm",
      [
        "tsx",
        "--test",
        "tests/e2e/slice0-foundation.test.ts",
        "tests/e2e/slice1-catalog.test.ts",
        "tests/e2e/slice2-storefront.test.ts",
        "tests/e2e/part1-backend.test.ts",
        "tests/e2e/part2-admin-crud.test.ts",
        "tests/e2e/part3-banners-offers.test.ts",
        "tests/e2e/pos-flow.test.ts",
      ],
      {
        stdio: "inherit",
        env: { ...process.env, TEST_APP_URL: BASE_URL },
      }
    );

    const code = await new Promise((resolve) => {
      testProc.on("close", resolve);
    });

    cleanup();
    process.exit(code ?? 1);
  } catch (err) {
    console.error("Test runner failed:", err);
    cleanup();
    process.exit(1);
  }
}

main();
