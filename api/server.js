const express = require("express");
const cors = require("cors");
require("dotenv").config();

const stationsRouter = require("./routes/stations");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors()); // allows future React frontend (different port) to call this API
app.use(express.json());

// Define and handle root route
app.get("/", (req, res) => {
  res.json({
    message: "Memphis Watershed Health Monitor API",
    endpoints: [
      "GET /api/stations",
      "GET /api/stations/:id/history?days=365",
    ],
  });
});

app.use("/api/stations", stationsRouter);

// Catch-all for unknown routes; returns clean JSON instead of an HTML error page
app.use((req, res) => {
  res.status(404).json({ error: "Not found" });
});

app.listen(PORT, () => {
  console.log(`Memphis Watershed API running at http://localhost:${PORT}`);
});
