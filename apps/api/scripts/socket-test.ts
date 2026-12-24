import "dotenv/config";
import { io, type Socket } from "socket.io-client";

const API_URL = "http://localhost:4000";

const userAToken = process.env.USER_A_TOKEN;
const userBToken = process.env.USER_B_TOKEN;
const conversationId = process.env.CONVERSATION_ID;

if (!userAToken || !userBToken || !conversationId) {
  throw new Error("Missing test environment variables");
}

function waitForConnection(socket: Socket): Promise<void> {
  return new Promise((resolve, reject) => {
    socket.once("connect", resolve);
    socket.once("connect_error", reject);
  });
}

async function main() {
  const userA = io(API_URL, {
    auth: { token: userAToken },
  });

  const userB = io(API_URL, {
    auth: { token: userBToken },
  });

  try {
    await Promise.all([waitForConnection(userA), waitForConnection(userB)]);

    console.log("Both users connected!");

    await Promise.all([waitForReady(userA), waitForReady(userB)]);

    console.log("Both users are ready!");

    const receivedMessage = new Promise<unknown>((resolve) => {
      userB.once("new_message", resolve);
    });

    const content = `Socket test ${Date.now()}`;

    // ارسال پیام توسط کاربر اول
    const acknowledgment = new Promise<{
      success: boolean;
      error?: string;
    }>((resolve) => {
      userA.emit("send_message", { conversationId, content }, resolve);
    });

    const [ack, message] = await Promise.all([acknowledgment, receivedMessage]);

    console.log("Sender acknowledgment:", ack);
    console.log("Message received by user B:", message);

    if (ack.success) {
      console.log("SUCCESS: Message sent and received!");
    } else {
      console.log("FAILED:", ack.error);
    }
  } finally {
    userA.disconnect();
    userB.disconnect();
  }
}

main().catch(console.error);

function waitForReady(socket: Socket): Promise<void> {
  return new Promise((resolve) => {
    socket.once("ready", resolve);
  });
}
