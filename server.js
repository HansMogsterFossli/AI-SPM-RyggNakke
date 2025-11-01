import express from "express";
import OpenAI from "openai";
import bodyParser from "body-parser";
import fs from "fs";
import path from "path";
import pdf from "pdfkit";

const app = express();
const port = process.env.PORT || 3000;
const __dirname = path.resolve();

app.use(express.static("public"));
app.use(bodyParser.json());

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const dataFile = path.join(__dirname, "data.json");
if (!fs.existsSync(dataFile)) fs.writeFileSync(dataFile, "[]");

function loadData() {
  return JSON.parse(fs.readFileSync(dataFile));
}

function saveData(data) {
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
}

app.post("/api/chat", async (req, res) => {
  const { messages } = req.body;

  try {
    const completion = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages,
    });

    const reply = completion.choices[0].message.content;

    if (reply.toLowerCase().includes("oppsummering")) {
      const all = loadData();
      all.push({ time: new Date().toISOString(), conversation: messages, summary: reply });
      saveData(all);
    }

    res.json({ reply });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Chat failed" });
  }
});

app.get("/api/data", (req, res) => {
  res.json(loadData());
});

app.get("/api/pdf/:index", (req, res) => {
  const idx = parseInt(req.params.index);
  const data = loadData();
  if (!data[idx]) return res.status(404).send("Not found");

  const doc = new pdf();
  res.setHeader("Content-Type", "application/pdf");
  doc.pipe(res);
  doc.fontSize(16).text("Pasientoppsummering", { align: "center" });
  doc.moveDown();
  doc.fontSize(12).text("Tidspunkt: " + data[idx].time);
  doc.moveDown();
  doc.text("Oppsummering:");
  doc.moveDown();
  doc.text(data[idx].summary);
  doc.end();
});

// Lege-side passordbeskyttelse
app.post("/api/login", (req, res) => {
  const { password } = req.body;
  if (password === "rygg2025") return res.json({ success: true });
  res.json({ success: false });
});

app.listen(port, () => console.log(`Server running on port ${port}`));
