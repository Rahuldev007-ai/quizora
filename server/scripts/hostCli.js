// Interactive host CLI helper to create a 3-question demo quiz and step through it.
import readline from "node:readline";
import { io } from "socket.io-client";
import { HOST_KEY, PORT } from "../src/config.js";

const DEMO_QUIZ = {
  title: "Evening Live Demo",
  secondsPerQuestion: 5,
  questions: [
    { text: "Which planet is closest to the Sun?", options: ["Venus", "Mercury", "Mars", "Earth"], correctIndex: 1 },
    { text: "What is the largest ocean on Earth?", options: ["Atlantic", "Indian", "Pacific", "Arctic"], correctIndex: 2 },
    { text: "Which language runs in a web browser?", options: ["Python", "JavaScript", "Rust", "Go"], correctIndex: 1 },
  ],
};

// Connects as host, creates the demo quiz, and listens for Enter or "q".
function startHostCli() {
  const socket = io(`http://localhost:${PORT}`, { transports: ["websocket"] });
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  socket.on("host:stats", (stats) => {
    console.log("host:stats:", stats);
  });

  socket.once("connect", () => {
    socket.emit("host:create", { key: HOST_KEY, quiz: DEMO_QUIZ }, (ack) => {
      console.log("host:create ack:", ack);
      console.log("Press Enter to send the next question, type q to quit");
    });
  });

  rl.on("line", (line) => {
    if (line.trim().toLowerCase() === "q") {
      rl.close();
      socket.close();
      process.exit(0);
    }
    socket.emit("host:next", { key: HOST_KEY }, (ack) => {
      console.log("host:next ack:", ack);
    });
  });
}

startHostCli();
