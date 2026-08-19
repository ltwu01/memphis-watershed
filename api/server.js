const express = require("express");
const cors = require("cors");
require("dotenv").config();

const stationsRouter = require("./routes/stations");
const dashboardRouter = require("./routes/dashboard");
const analyzeRouter = require("./routes/analyze");
const askRouter = require("./routes/ask");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors()); // allows the React frontend (different port) to call this API
app.use(express.json());

// Define and handle root route
app.get("/", (req, res) => {
  res.json({
    message: "Memphis Watershed Health Monitor API",
    endpoints: [
      "GET /api/stations",
      "GET /api/stations/:id/history?days=365",
      "GET /api/dashboard",
      "POST /api/analyze",
      "POST /api/ask",
    ],
  });
});

app.use("/api/stations", stationsRouter);
app.use("/api/dashboard", dashboardRouter);
app.use("/api/analyze", analyzeRouter);
app.use("/api/ask", askRouter);

// Catch-all for unknown routes; returns clean JSON instead of an HTML error page
app.use((req, res) => {
  res.status(404).json({ error: "Not found" });
});

app.listen(PORT, () => {
  console.log(`Memphis Watershed API running at http://localhost:${PORT}`);
});
