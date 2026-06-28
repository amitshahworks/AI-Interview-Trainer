// server.js
// This is the entry point of our backend. It sets up Express,
// connects to MongoDB, and wires up our routes.

require("dotenv").config();
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");

// Connect to the database before we start handling requests
connectDB();

const app = express();

// Allow our React frontend (running on a different port) to call this API
app.use(cors());

// Parse incoming JSON request bodies. We raise the limit a bit because
// profile photos are sent as base64 strings, which are larger than plain text.
app.use(express.json({ limit: "5mb" }));

// Simple health check route - useful to confirm the server is alive
app.get("/", (req, res) => {
  res.send("AI Interview Trainer API is running");
});

// Feature routes
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/interview", require("./routes/interviewRoutes"));
app.use("/api/dashboard", require("./routes/dashboardRoutes"));
app.use("/api/user", require("./routes/userRoutes"));

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
