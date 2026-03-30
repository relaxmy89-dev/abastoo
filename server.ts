import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  const PORT = 3000;

  // In-memory state
  let products = [
    { id: "1", name: "Cajón de Tomate Perita", image: "https://picsum.photos/seed/tomato/400/300" },
    { id: "2", name: "Bolsa de Papa Blanca", image: "https://picsum.photos/seed/potato/400/300" },
    { id: "3", name: "Bolsa de Cebolla", image: "https://picsum.photos/seed/onion/400/300" },
    { id: "4", name: "Cajón de Manzana Roja", image: "https://picsum.photos/seed/apple/400/300" },
    { id: "5", name: "Cajón de Banana", image: "https://picsum.photos/seed/banana/400/300" },
    { id: "6", name: "Bolsa de Zanahoria", image: "https://picsum.photos/seed/carrot/400/300" },
  ];

  let prices: Record<string, number> = {
    "1": 12500,
    "2": 8500,
    "3": 6200,
    "4": 15000,
    "5": 11000,
    "6": 5500,
  };

  let orders: any[] = [];

  // Socket.io logic
  io.on("connection", (socket) => {
    console.log("Client connected:", socket.id);

    // Send initial data
    socket.emit("init", { products, orders });

    // Handle new order
    socket.on("create-order", (orderData) => {
      const newOrder = {
        id: Math.random().toString(36).substr(2, 9),
        customerName: orderData.customerName || "Cliente Anon",
        items: orderData.items, // [{ productId, quantity }]
        status: "Pendiente",
        total: 0,
        createdAt: new Date().toISOString(),
      };
      orders.push(newOrder);
      io.emit("order-update", orders);
    });

    // Handle status update (Seller)
    socket.on("update-order-status", ({ orderId, status, total }) => {
      const orderIndex = orders.findIndex(o => o.id === orderId);
      if (orderIndex !== -1) {
        orders[orderIndex].status = status;
        if (total !== undefined) {
          orders[orderIndex].total = total;
        }
        io.emit("order-update", orders);
      }
    });

    // Handle price update (Seller)
    socket.on("update-price", ({ productId, price }) => {
      prices[productId] = price;
      socket.emit("prices-update", prices); // Only send to seller? Or everyone? 
      // Requirement says prices are private, so we only send to seller when requested.
    });

    socket.on("get-prices", () => {
      socket.emit("prices-update", prices);
    });

    socket.on("disconnect", () => {
      console.log("Client disconnected:", socket.id);
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
