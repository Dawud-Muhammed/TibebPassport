import { runCommand } from "./command";

if (process.env.RUN_DEVNET_TESTS === "1") {
  runCommand(async () => {
    const { runDemoFlow } = await import("./demo-flow");
    await runDemoFlow();
  });
} else {
  console.log(
    "Devnet integration is gated. Set RUN_DEVNET_TESTS=1 to register, purchase and check a sample.",
  );
}
