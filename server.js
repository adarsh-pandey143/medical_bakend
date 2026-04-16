require("dotenv").config();
const express = require("express");
const sql = require("mssql");
const cors = require("cors");
const bodyParser = require("body-parser");
const multer = require("multer");
const fs = require("fs");
const path = require("path");

// Create uploads folder if not exists
const uploadDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir);
}

// Multer storage configuration
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "uploads/");
  },
  filename: function (req, file, cb) {
    const uniqueName = Date.now() + "-" + file.originalname;
    cb(null, uniqueName);
  }
});
const upload = multer({ storage });

const app = express();
const PORT = 5000;

// Middleware
app.use(cors());
app.use(bodyParser.json());

// MSSQL Configuration
const dbConfig = {
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  server: process.env.DB_SERVER,
  database: process.env.DB_DATABASE,
  port: parseInt(process.env.DB_PORT),
  options: {
    encrypt: false,
    trustServerCertificate: true,
  },
};

// Connect to MSSQL
sql.connect(dbConfig)
  .then(() => console.log("Connected to MSSQL"))
  .catch((err) => console.error("MSSQL Connection Error: ", err));

// Routes

// Signup
app.post("/api/signup", async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password || !role) return res.status(400).send("All fields required");

  try {
    // Check if email exists
    const existing = await sql.query`SELECT * FROM Users WHERE email=${email}`;
    if (existing.recordset.length > 0) return res.status(400).send("Email already registered");

    await sql.query`INSERT INTO Users (name, email, password, role) VALUES (${name}, ${email}, ${password}, ${role})`;
    res.json({ message: "Signup successful" });
  } catch (err) {
    res.status(500).send(err.message);
  }
});

// Login
app.post("/api/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).send("Email and password required");

  try {
    const result = await sql.query`SELECT * FROM Users WHERE email=${email} AND password=${password}`;
    if (result.recordset.length === 0) return res.status(401).send("Invalid credentials");

    const user = result.recordset[0];
    res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    });
  } catch (err) {
    res.status(500).send(err.message);
  }
});
// Get all products
app.get("/api/products", async (req, res) => {
  try {
    const result = await sql.query("SELECT * FROM Products");
    res.json(result.recordset);
  } catch (err) {
    res.status(500).send(err.message);
  }
});

// Add new product (image optional)
app.post("/api/products", upload.single("image"), async (req, res) => {
  const {
    category,
    name,
    price,
    stock,
    description,
    expiry,
    manufacturer,
    dosage,
    prescription
  } = req.body;

  if (!category || !name || !price || !stock || !description || !expiry) {
    return res.status(400).send("Please provide all mandatory fields (image is optional).");
  }

  // Image path (optional)
  const imagePath = req.file ? req.file.path : null;

  try {
    await sql.query`INSERT INTO Products 
      (category, name, price, stock, description, expiry, manufacturer, dosage, prescription, imagePath) 
      VALUES 
      (${category}, ${name}, ${price}, ${stock}, ${description}, ${expiry}, ${manufacturer}, ${dosage}, ${prescription}, ${imagePath})`;

    res.json({ message: "Product added successfully!" });
  } catch (err) {
    res.status(500).send(err.message);
  }
});

// Update product
app.put("/api/products/:id", upload.single("image"), async (req, res) => {
  const { id } = req.params;
  const {
    category,
    name,
    price,
    stock,
    description,
    expiry,
    manufacturer,
    dosage,
    prescription
  } = req.body;

  const imagePath = req.file ? req.file.path : null;

  try {
    if (imagePath) {
      await sql.query`UPDATE Products SET 
        category=${category}, name=${name}, price=${price}, stock=${stock}, 
        description=${description}, expiry=${expiry}, manufacturer=${manufacturer}, 
        dosage=${dosage}, prescription=${prescription}, imagePath=${imagePath} 
        WHERE id=${id}`;
    } else {
      await sql.query`UPDATE Products SET 
        category=${category}, name=${name}, price=${price}, stock=${stock}, 
        description=${description}, expiry=${expiry}, manufacturer=${manufacturer}, 
        dosage=${dosage}, prescription=${prescription} 
        WHERE id=${id}`;
    }
    res.json({ message: "Product updated successfully!" });
  } catch (err) {
    res.status(500).send(err.message);
  }
});

// Delete product
app.delete("/api/products/:id", async (req, res) => {
  const { id } = req.params;
  try {
    await sql.query`DELETE FROM Products WHERE id=${id}`;
    res.json({ message: "Product deleted successfully" });
  } catch (err) {
    res.status(500).send(err.message);
  }
});

// Create Order
app.post("/api/orders", async (req, res) => {
  const { customerName, email, phone, address, items, totalAmount } = req.body;

  if (!customerName || !email || !phone || !address || !items || !totalAmount) {
    return res.status(400).send("Please provide all order details.");
  }

  try {
    await sql.query`
      INSERT INTO Orders (customerName, email, phone, address, items, totalAmount)
      VALUES (${customerName}, ${email}, ${phone}, ${address}, ${JSON.stringify(items)}, ${totalAmount})
    `;
    res.json({ message: "Order placed successfully!" });
  } catch (err) {
    res.status(500).send(err.message);
  }
});

// Start server
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));