import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

// middleware
app.use(
  cors({
    origin: [process.env.CLIENT_URL, "http://localhost:3000"],
    credentials: true,
  }),
);
app.use(express.json());

// database connection
mongoose
  .connect(process.env.MONGODB_URI, { dbName: "RenewRoute" })
  .then(() => console.log("MongoDB connected"))
  .catch((error) => console.log("MongoDB connection error:", error.message));

// ---------- models ----------
const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    description: { type: String, required: true },
    image: { type: String, required: true },
    pricePerKg: { type: Number, required: true, min: 0 },
    acceptedExamples: [{ type: String }],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

const Category =
  mongoose.models.Category || mongoose.model("Category", categorySchema);

// ---------- seed data ----------
const seedCategories = [
  {
    name: "Plastic Waste",
    description:
      "Bottles, containers, bags and other plastic items collected and sent for recycling into new products.",
    image:
      "https://i.ibb.co.com/CSy8XBY/tanvi-sharma-4b-D2p5zbd-A-unsplash.jpg",
    pricePerKg: 30,
    acceptedExamples: ["Plastic bottles", "Containers", "Bags", "Buckets"],
  },
  {
    name: "Paper & Cardboard",
    description:
      "Old newspapers, books, cartons and cardboard boxes recycled into fresh paper products.",
    image:
      "https://i.ibb.co.com/LdJ9gMbD/nathan-cima-TQuq2-Ot-LBNU-unsplash.jpg",
    pricePerKg: 15,
    acceptedExamples: ["Newspapers", "Books", "Cartons", "Cardboard boxes"],
  },
  {
    name: "Glass Waste",
    description:
      "Glass bottles and jars that can be melted and remade again and again without losing quality.",
    image:
      "https://i.ibb.co.com/yFKKnLNV/nareeta-martin-Q-j-A45-Y58q-Q-unsplash.jpg",
    pricePerKg: 10,
    acceptedExamples: ["Glass bottles", "Jars", "Broken glass"],
  },
  {
    name: "Metal Waste",
    description:
      "Iron, aluminium, copper and other metal scraps collected for reuse in new metal products.",
    image:
      "https://i.ibb.co.com/svyR7ht5/ian-yates-55-Zd-SAo-Vgo-I-unsplash.jpg",
    pricePerKg: 80,
    acceptedExamples: ["Iron", "Aluminium cans", "Copper wire", "Steel items"],
  },
  {
    name: "E-Waste",
    description:
      "Old electronics, batteries and cables handled safely so harmful parts never reach the soil.",
    image:
      "https://i.ibb.co.com/6R16WCgY/nathan-cima-G09-BIFd-UAGU-unsplash.jpg",
    pricePerKg: 120,
    acceptedExamples: ["Old phones", "Batteries", "Cables", "Chargers"],
  },
  {
    name: "Organic Waste",
    description:
      "Food scraps and garden waste turned into compost that helps new plants grow.",
    image:
      "https://i.ibb.co.com/VcYtPJGQ/sinitta-leunen-bzl4kpsy-Vm0-unsplash.jpg",
    pricePerKg: 5,
    acceptedExamples: [
      "Food scraps",
      "Vegetable peels",
      "Leaves",
      "Garden waste",
    ],
  },
];

// ---------- routes ----------
app.get("/", (req, res) => {
  res.send("RenewRoute server is running");
});

// seed categories (browser e ekbar khullei database e dhuke jabe)
app.get("/api/seed/categories", async (req, res) => {
  try {
    for (const category of seedCategories) {
      await Category.updateOne(
        { name: category.name },
        { $set: category },
        { upsert: true },
      );
    }
    res.send({ message: `${seedCategories.length} categories seeded` });
  } catch (error) {
    res.status(500).send({ message: "Seed failed", error: error.message });
  }
});

// get active categories
app.get("/api/categories", async (req, res) => {
  try {
    const categories = await Category.find({ isActive: true }).sort({
      createdAt: 1,
    });
    res.send(categories);
  } catch (error) {
    res.status(500).send({ message: "Failed to load categories" });
  }
});
//  END OF ROUTES
app.listen(port, () => {
  console.log(`RenewRoute server running on port ${port}`);
});
