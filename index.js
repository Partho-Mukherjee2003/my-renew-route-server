import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import dotenv from "dotenv";
import { createRemoteJWKSet, jwtVerify } from "jose";

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;
const clientUrl = process.env.CLIENT_URL || "http://localhost:3000";

// middleware
app.use(
  cors({
    origin: [clientUrl, "http://localhost:3000"],
    credentials: true,
  }),
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
// database connection (auto-reconnect for serverless)
let dbPromise = null;

const connectDB = () => {
  if (mongoose.connection.readyState === 1) return Promise.resolve();
  if (!dbPromise) {
    dbPromise = mongoose
      .connect(process.env.MONGODB_URI, { dbName: "RenewRoute" })
      .then(() => console.log("MongoDB connected"))
      .catch((error) => {
        dbPromise = null;
        console.log("MongoDB connection error:", error.message);
        throw error;
      });
  }
  return dbPromise;
};

connectDB().catch(() => {});

app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch {
    res.status(500).send({ message: "Database connection failed" });
  }
});

// ---------- auth middleware ----------
const JWKS = createRemoteJWKSet(new URL(`${clientUrl}/api/auth/jwks`));

const verifyToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).send({ message: "Unauthorized access" });
  }

  const token = authHeader.split(" ")[1];

  try {
    const { payload } = await jwtVerify(token, JWKS);
    const userId = payload.sub;

    const user = await mongoose.connection.db
      .collection("user")
      .findOne({ _id: new mongoose.Types.ObjectId(userId) });

    if (!user) {
      return res.status(401).send({ message: "User not found" });
    }
    if (user.isActive === false) {
      return res.status(403).send({ message: "Your account is deactivated" });
    }

    req.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role || "customer",
    };
    next();
  } catch (error) {
    return res.status(401).send({ message: "Invalid or expired token" });
  }
};

const requireAdmin = (req, res, next) => {
  if (req.user.role !== "admin") {
    return res.status(403).send({ message: "Admin access only" });
  }
  next();
};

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

const serviceAreaSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    city: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

const ServiceArea =
  mongoose.models.ServiceArea ||
  mongoose.model("ServiceArea", serviceAreaSchema);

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

const seedAreas = [
  {
    name: "Mirpur",
    city: "Dhaka",
    description: "Mirpur 1 to 14 and nearby areas",
  },
  { name: "Uttara", city: "Dhaka", description: "All Uttara sectors" },
  {
    name: "Dhanmondi",
    city: "Dhaka",
    description: "Dhanmondi and Mohammadpur",
  },
  { name: "Banani", city: "Dhaka", description: "Banani and Gulshan" },
  { name: "Motijheel", city: "Dhaka", description: "Motijheel and Kamalapur" },
  { name: "Jatrabari", city: "Dhaka", description: "Jatrabari and Demra" },
  {
    name: "Badda",
    city: "Dhaka",
    description: "Badda, Rampura and Aftabnagar",
  },
  { name: "Khilgaon", city: "Dhaka", description: "Khilgaon and Mugda" },
  { name: "Pallabi", city: "Dhaka", description: "Pallabi and Mirpur DOHS" },
  {
    name: "Cantonment",
    city: "Dhaka",
    description: "Dhaka Cantonment and Banani DOHS",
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
        { $set: { ...category, isActive: true } },
        { upsert: true },
      );
    }
    res.send({ message: `${seedCategories.length} categories seeded` });
  } catch (error) {
    res.status(500).send({ message: "Seed failed", error: error.message });
  }
});

// get active categories (public)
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

// seed service areas
app.get("/api/seed/areas", async (req, res) => {
  try {
    for (const area of seedAreas) {
      await ServiceArea.updateOne(
        { name: area.name },
        { $set: { ...area, isActive: true } },
        { upsert: true },
      );
    }
    res.send({ message: `${seedAreas.length} service areas seeded` });
  } catch (error) {
    res.status(500).send({ message: "Seed failed", error: error.message });
  }
});

// get active service areas (public)
app.get("/api/areas", async (req, res) => {
  try {
    const areas = await ServiceArea.find({ isActive: true }).sort({
      createdAt: 1,
    });
    res.send(areas);
  } catch (error) {
    res.status(500).send({ message: "Failed to load service areas" });
  }
});

// ---------- admin category routes ----------
// get all categories (admin)
app.get(
  "/api/admin/categories",
  verifyToken,
  requireAdmin,
  async (req, res) => {
    try {
      const categories = await Category.find().sort({ createdAt: 1 });
      res.send(categories);
    } catch (error) {
      res.status(500).send({ message: "Failed to load categories" });
    }
  },
);

// create category (admin)
app.post(
  "/api/admin/categories",
  verifyToken,
  requireAdmin,
  async (req, res) => {
    try {
      const {
        name,
        description,
        image,
        pricePerKg,
        acceptedExamples,
        isActive,
      } = req.body;

      if (!name || !description || !image || pricePerKg === undefined) {
        return res.status(400).send({ message: "All fields are required" });
      }
      if (Number(pricePerKg) < 0) {
        return res.status(400).send({ message: "Price cannot be negative" });
      }

      const exists = await Category.findOne({ name: name.trim() });
      if (exists) {
        return res
          .status(400)
          .send({ message: "A category with this name already exists" });
      }

      const category = await Category.create({
        name: name.trim(),
        description,
        image,
        pricePerKg: Number(pricePerKg),
        acceptedExamples: acceptedExamples || [],
        isActive: isActive !== false,
      });
      res.status(201).send(category);
    } catch (error) {
      res.status(500).send({ message: "Failed to create category" });
    }
  },
);

// update category (admin)
app.patch(
  "/api/admin/categories/:id",
  verifyToken,
  requireAdmin,
  async (req, res) => {
    try {
      const {
        name,
        description,
        image,
        pricePerKg,
        acceptedExamples,
        isActive,
      } = req.body;

      if (pricePerKg !== undefined && Number(pricePerKg) < 0) {
        return res.status(400).send({ message: "Price cannot be negative" });
      }

      if (name) {
        const exists = await Category.findOne({
          name: name.trim(),
          _id: { $ne: req.params.id },
        });
        if (exists) {
          return res
            .status(400)
            .send({ message: "A category with this name already exists" });
        }
      }

      const category = await Category.findByIdAndUpdate(
        req.params.id,
        {
          ...(name && { name: name.trim() }),
          ...(description && { description }),
          ...(image && { image }),
          ...(pricePerKg !== undefined && { pricePerKg: Number(pricePerKg) }),
          ...(acceptedExamples && { acceptedExamples }),
          ...(isActive !== undefined && { isActive }),
        },
        { new: true, runValidators: true },
      );

      if (!category) {
        return res.status(404).send({ message: "Category not found" });
      }
      res.send(category);
    } catch (error) {
      res.status(500).send({ message: "Failed to update category" });
    }
  },
);

// delete category (admin)
app.delete(
  "/api/admin/categories/:id",
  verifyToken,
  requireAdmin,
  async (req, res) => {
    try {
      const used = await CollectionRequest.exists({
        "items.categoryId": req.params.id,
      });
      if (used) {
        return res.status(400).send({
          message:
            "This category is used in pickup requests. Deactivate it instead.",
        });
      }
      const category = await Category.findByIdAndDelete(req.params.id);
      if (!category) {
        return res.status(404).send({ message: "Category not found" });
      }
      res.send({ message: "Category deleted" });
    } catch (error) {
      res.status(500).send({ message: "Failed to delete category" });
    }
  },
);

// ---------- admin service area routes ----------
// get all service areas (admin)
app.get("/api/admin/areas", verifyToken, requireAdmin, async (req, res) => {
  try {
    const areas = await ServiceArea.find().sort({ createdAt: 1 });
    res.send(areas);
  } catch (error) {
    res.status(500).send({ message: "Failed to load service areas" });
  }
});

// create service area (admin)
app.post("/api/admin/areas", verifyToken, requireAdmin, async (req, res) => {
  try {
    const { name, city, description, isActive } = req.body;
    if (!name || !city) {
      return res.status(400).send({ message: "Name and city are required" });
    }
    const exists = await ServiceArea.findOne({ name: name.trim() });
    if (exists) {
      return res
        .status(400)
        .send({ message: "An area with this name already exists" });
    }
    const area = await ServiceArea.create({
      name: name.trim(),
      city: city.trim(),
      description: description || "",
      isActive: isActive !== false,
    });
    res.status(201).send(area);
  } catch (error) {
    res.status(500).send({ message: "Failed to create service area" });
  }
});

// update service area (admin)
app.patch(
  "/api/admin/areas/:id",
  verifyToken,
  requireAdmin,
  async (req, res) => {
    try {
      const { name, city, description, isActive } = req.body;
      if (name) {
        const exists = await ServiceArea.findOne({
          name: name.trim(),
          _id: { $ne: req.params.id },
        });
        if (exists) {
          return res
            .status(400)
            .send({ message: "An area with this name already exists" });
        }
      }
      const area = await ServiceArea.findByIdAndUpdate(
        req.params.id,
        {
          ...(name && { name: name.trim() }),
          ...(city && { city: city.trim() }),
          ...(description !== undefined && { description }),
          ...(isActive !== undefined && { isActive }),
        },
        { new: true, runValidators: true },
      );
      if (!area) {
        return res.status(404).send({ message: "Service area not found" });
      }
      res.send(area);
    } catch (error) {
      res.status(500).send({ message: "Failed to update service area" });
    }
  },
);

// delete service area (admin)
// delete service area (admin)
app.delete(
  "/api/admin/areas/:id",
  verifyToken,
  requireAdmin,
  async (req, res) => {
    try {
      const used = await CollectionRequest.exists({ areaId: req.params.id });
      if (used) {
        return res.status(400).send({
          message:
            "This area is used in pickup requests. Deactivate it instead.",
        });
      }
      const area = await ServiceArea.findByIdAndDelete(req.params.id);
      if (!area) {
        return res.status(404).send({ message: "Service area not found" });
      }
      res.send({ message: "Service area deleted" });
    } catch (error) {
      res.status(500).send({ message: "Failed to delete service area" });
    }
  },
);

// ---------- admin operator routes ----------
// get all operators (admin)
app.get("/api/admin/operators", verifyToken, requireAdmin, async (req, res) => {
  try {
    const operators = await mongoose.connection.db
      .collection("user")
      .find({ role: "operator" })
      .sort({ createdAt: 1 })
      .toArray();
    res.send(
      operators.map((operator) => ({
        _id: operator._id.toString(),
        name: operator.name,
        email: operator.email,
        phone: operator.phone || "",
        image: operator.image || "",
        isActive: operator.isActive !== false,
        createdAt: operator.createdAt,
      })),
    );
  } catch (error) {
    res.status(500).send({ message: "Failed to load operators" });
  }
});

// create operator (admin)
app.post(
  "/api/admin/operators",
  verifyToken,
  requireAdmin,
  async (req, res) => {
    try {
      const { name, email, phone, password } = req.body;
      if (!name || !email || !phone || !password) {
        return res.status(400).send({ message: "All fields are required" });
      }
      if (password.length < 8) {
        return res
          .status(400)
          .send({ message: "Password must be at least 8 characters" });
      }

      const exists = await mongoose.connection.db
        .collection("user")
        .findOne({ email: email.trim().toLowerCase() });
      if (exists) {
        return res
          .status(400)
          .send({ message: "An account with this email already exists" });
      }

      const signUpRes = await fetch(`${clientUrl}/api/auth/sign-up/email`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: clientUrl },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
          phone: phone.trim(),
        }),
      });
      const signUpData = await signUpRes.json();
      if (!signUpRes.ok) {
        return res
          .status(400)
          .send({ message: signUpData.message || "Failed to create operator" });
      }

      await mongoose.connection.db
        .collection("user")
        .updateOne(
          { email: email.trim().toLowerCase() },
          { $set: { role: "operator", phone: phone.trim(), isActive: true } },
        );

      res.status(201).send({ message: "Operator created successfully" });
    } catch (error) {
      res.status(500).send({ message: "Failed to create operator" });
    }
  },
);

// update operator (admin)
app.patch(
  "/api/admin/operators/:id",
  verifyToken,
  requireAdmin,
  async (req, res) => {
    try {
      const { name, phone, isActive } = req.body;
      const result = await mongoose.connection.db.collection("user").updateOne(
        { _id: new mongoose.Types.ObjectId(req.params.id), role: "operator" },
        {
          $set: {
            ...(name && { name: name.trim() }),
            ...(phone && { phone: phone.trim() }),
            ...(isActive !== undefined && { isActive }),
          },
        },
      );
      if (result.matchedCount === 0) {
        return res.status(404).send({ message: "Operator not found" });
      }
      res.send({ message: "Operator updated" });
    } catch (error) {
      res.status(500).send({ message: "Failed to update operator" });
    }
  },
);

// delete operator (admin)
app.delete(
  "/api/admin/operators/:id",
  verifyToken,
  requireAdmin,
  async (req, res) => {
    try {
      const operatorId = new mongoose.Types.ObjectId(req.params.id);
      const operator = await mongoose.connection.db
        .collection("user")
        .findOne({ _id: operatorId, role: "operator" });
      if (!operator) {
        return res.status(404).send({ message: "Operator not found" });
      }
      const used = await CollectionRequest.exists({
        operatorId: req.params.id,
      });
      if (used) {
        return res.status(400).send({
          message:
            "This operator has collection records. Deactivate the account instead.",
        });
      }
      await mongoose.connection.db
        .collection("session")
        .deleteMany({ userId: operatorId });
      await mongoose.connection.db
        .collection("account")
        .deleteMany({ userId: operatorId });
      await mongoose.connection.db
        .collection("user")
        .deleteOne({ _id: operatorId });
      res.send({ message: "Operator deleted" });
    } catch (error) {
      res.status(500).send({ message: "Failed to delete operator" });
    }
  },
);

// ---------- collection request model ----------
const requestItemSchema = new mongoose.Schema(
  {
    categoryId: { type: mongoose.Schema.Types.ObjectId, required: true },
    categoryName: { type: String, required: true },
    categoryImage: { type: String, default: "" },
    pricePerKg: { type: Number, required: true, min: 0 },
    estimatedKg: { type: Number, required: true, min: 0 },
    actualKg: { type: Number, default: null },
    recyclableKg: { type: Number, default: null },
    nonRecyclableKg: { type: Number, default: null },
    description: { type: String, default: "" },
    image: { type: String, default: "" },
    recyclingStatus: {
      type: String,
      enum: ["PENDING", "PROCESSED"],
      default: "PENDING",
    },
  },
  { _id: true },
);

const collectionRequestSchema = new mongoose.Schema(
  {
    requestNumber: { type: String, required: true, unique: true },
    customerId: { type: String, required: true, index: true },
    customerName: { type: String, required: true },
    customerEmail: { type: String, required: true },
    customerPhone: { type: String, default: "" },
    items: { type: [requestItemSchema], required: true },
    pickupAddress: { type: String, required: true },
    areaId: { type: mongoose.Schema.Types.ObjectId, required: true },
    areaName: { type: String, required: true },
    preferredDate: { type: Date, required: true },
    preferredTimeSlot: { type: String, required: true },
    instructions: { type: String, default: "" },
    status: {
      type: String,
      enum: [
        "REQUESTED",
        "APPROVED",
        "SCHEDULED",
        "COLLECTED",
        "AWAITING_PAYMENT",
        "PAID",
        "COMPLETED",
        "REJECTED",
        "CANCELLED",
      ],
      default: "REQUESTED",
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ["UNPAID", "PENDING", "PAID", "FAILED"],
      default: "UNPAID",
    },
    estimatedFee: { type: Number, required: true, min: 0 },
    finalFee: { type: Number, default: null },
    operatorId: { type: String, default: null, index: true },
    operatorName: { type: String, default: "" },
    scheduledDate: { type: Date, default: null },
    scheduledTimeSlot: { type: String, default: "" },
    collectedAt: { type: Date, default: null },
    collectionProofImage: { type: String, default: "" },
    operatorNotes: { type: String, default: "" },
    rejectionReason: { type: String, default: "" },
    recyclingCenterId: { type: String, default: null },
    recyclingCenterName: { type: String, default: "" },
    processingNotes: { type: String, default: "" },
    timeline: [
      {
        status: { type: String, required: true },
        note: { type: String, default: "" },
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true },
);

const CollectionRequest =
  mongoose.models.CollectionRequest ||
  mongoose.model("CollectionRequest", collectionRequestSchema);

// ---------- notification model ----------
const notificationSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    requestId: { type: String, default: null },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true },
);

const Notification =
  mongoose.models.Notification ||
  mongoose.model("Notification", notificationSchema);

const notify = async (userId, title, message, requestId = null) => {
  if (!userId) return;
  await Notification.create({ userId, title, message, requestId });
};

const notifyAdmins = async (title, message, requestId = null) => {
  const admins = await mongoose.connection.db
    .collection("user")
    .find({ role: "admin" })
    .toArray();
  for (const admin of admins) {
    await notify(admin._id.toString(), title, message, requestId);
  }
};

const requireCustomer = (req, res, next) => {
  if (req.user.role !== "customer") {
    return res.status(403).send({ message: "Customer access only" });
  }
  next();
};

// ---------- customer request routes ----------
// create pickup request (customer)
app.post(
  "/api/customer/requests",
  verifyToken,
  requireCustomer,
  async (req, res) => {
    try {
      const {
        items,
        pickupAddress,
        areaId,
        preferredDate,
        preferredTimeSlot,
        instructions,
      } = req.body;

      if (!items || items.length === 0) {
        return res
          .status(400)
          .send({ message: "Select at least one waste category" });
      }
      if (!pickupAddress || !areaId || !preferredDate || !preferredTimeSlot) {
        return res
          .status(400)
          .send({ message: "Address, area, date and time slot are required" });
      }

      const area = await ServiceArea.findOne({ _id: areaId, isActive: true });
      if (!area) {
        return res
          .status(400)
          .send({ message: "Selected service area is not available" });
      }

      const requestItems = [];
      let estimatedFee = 0;

      for (const item of items) {
        const category = await Category.findOne({
          _id: item.categoryId,
          isActive: true,
        });
        if (!category) {
          return res
            .status(400)
            .send({ message: "One selected category is not available" });
        }
        const estimatedKg = Number(item.estimatedKg);
        if (!estimatedKg || estimatedKg <= 0) {
          return res
            .status(400)
            .send({ message: `Enter estimated kg for ${category.name}` });
        }
        estimatedFee += estimatedKg * category.pricePerKg;
        requestItems.push({
          categoryId: category._id,
          categoryName: category.name,
          categoryImage: category.image,
          pricePerKg: category.pricePerKg,
          estimatedKg,
          description: item.description || "",
          image: item.image || "",
        });
      }

      const requestNumber = `RR-${Date.now().toString().slice(-8)}`;

      const request = await CollectionRequest.create({
        requestNumber,
        customerId: req.user.id,
        customerName: req.user.name,
        customerEmail: req.user.email,
        customerPhone: req.user.phone || "",
        items: requestItems,
        pickupAddress,
        areaId: area._id,
        areaName: area.name,
        preferredDate,
        preferredTimeSlot,
        instructions: instructions || "",
        estimatedFee,
        timeline: [{ status: "REQUESTED", note: "Pickup request submitted" }],
      });

      await notifyAdmins(
        "New pickup request",
        `${req.user.name} requested a pickup (${requestNumber}) in ${area.name}.`,
        request._id.toString(),
      );

      res.status(201).send(request);
    } catch (error) {
      res.status(500).send({ message: "Failed to create request" });
    }
  },
);

// get my requests (customer)
app.get(
  "/api/customer/requests",
  verifyToken,
  requireCustomer,
  async (req, res) => {
    try {
      const { search = "", status = "", sort = "newest" } = req.query;
      const query = { customerId: req.user.id };
      if (status) query.status = status;
      if (search) query.requestNumber = { $regex: search, $options: "i" };

      const requests = await CollectionRequest.find(query).sort({
        createdAt: sort === "oldest" ? 1 : -1,
      });
      res.send(requests);
    } catch (error) {
      res.status(500).send({ message: "Failed to load requests" });
    }
  },
);

// get one request (customer, own only)
app.get(
  "/api/customer/requests/:id",
  verifyToken,
  requireCustomer,
  async (req, res) => {
    try {
      const request = await CollectionRequest.findOne({
        _id: req.params.id,
        customerId: req.user.id,
      });
      if (!request)
        return res.status(404).send({ message: "Request not found" });
      res.send(request);
    } catch (error) {
      res.status(500).send({ message: "Failed to load request" });
    }
  },
);

// cancel request (customer)
app.patch(
  "/api/customer/requests/:id/cancel",
  verifyToken,
  requireCustomer,
  async (req, res) => {
    try {
      const request = await CollectionRequest.findOne({
        _id: req.params.id,
        customerId: req.user.id,
      });
      if (!request)
        return res.status(404).send({ message: "Request not found" });

      if (!["REQUESTED", "APPROVED", "SCHEDULED"].includes(request.status)) {
        return res
          .status(400)
          .send({ message: "This request can no longer be cancelled" });
      }

      request.status = "CANCELLED";
      request.timeline.push({
        status: "CANCELLED",
        note: "Cancelled by customer",
      });
      await request.save();

      await notifyAdmins(
        "Request cancelled",
        `${request.customerName} cancelled request ${request.requestNumber}.`,
        request._id.toString(),
      );
      if (request.operatorId) {
        await notify(
          request.operatorId,
          "Request cancelled",
          `Request ${request.requestNumber} was cancelled by the customer.`,
          request._id.toString(),
        );
      }

      res.send(request);
    } catch (error) {
      res.status(500).send({ message: "Failed to cancel request" });
    }
  },
);

// get my notifications
app.get("/api/notifications", verifyToken, async (req, res) => {
  try {
    const notifications = await Notification.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .limit(30);
    res.send(notifications);
  } catch (error) {
    res.status(500).send({ message: "Failed to load notifications" });
  }
});

// mark notification as read
app.patch("/api/notifications/:id/read", verifyToken, async (req, res) => {
  try {
    await Notification.updateOne(
      { _id: req.params.id, userId: req.user.id },
      { $set: { isRead: true } },
    );
    res.send({ message: "Marked as read" });
  } catch (error) {
    res.status(500).send({ message: "Failed to update notification" });
  }
});

// ---------- admin request routes ----------
// get all requests (admin)
app.get("/api/admin/requests", verifyToken, requireAdmin, async (req, res) => {
  try {
    const { search = "", status = "", paymentStatus = "" } = req.query;
    const query = {};
    if (status) query.status = status;
    if (paymentStatus) query.paymentStatus = paymentStatus;
    if (search) {
      query.$or = [
        { requestNumber: { $regex: search, $options: "i" } },
        { customerName: { $regex: search, $options: "i" } },
      ];
    }
    const requests = await CollectionRequest.find(query).sort({
      createdAt: -1,
    });
    res.send(requests);
  } catch (error) {
    res.status(500).send({ message: "Failed to load requests" });
  }
});

// get one request (admin)
app.get(
  "/api/admin/requests/:id",
  verifyToken,
  requireAdmin,
  async (req, res) => {
    try {
      const request = await CollectionRequest.findById(req.params.id);
      if (!request)
        return res.status(404).send({ message: "Request not found" });
      res.send(request);
    } catch (error) {
      res.status(500).send({ message: "Failed to load request" });
    }
  },
);

// approve and assign operator / reassign (admin)
app.patch(
  "/api/admin/requests/:id/approve",
  verifyToken,
  requireAdmin,
  async (req, res) => {
    try {
      const { operatorId } = req.body;
      if (!operatorId) {
        return res.status(400).send({ message: "Select an operator" });
      }

      const request = await CollectionRequest.findById(req.params.id);
      if (!request)
        return res.status(404).send({ message: "Request not found" });

      if (!["REQUESTED", "APPROVED", "SCHEDULED"].includes(request.status)) {
        return res
          .status(400)
          .send({ message: "This request can no longer be assigned" });
      }

      const operator = await mongoose.connection.db.collection("user").findOne({
        _id: new mongoose.Types.ObjectId(operatorId),
        role: "operator",
      });
      if (!operator)
        return res.status(404).send({ message: "Operator not found" });
      if (operator.isActive === false) {
        return res
          .status(400)
          .send({ message: "This operator is deactivated" });
      }

      const isReassign =
        request.operatorId && request.operatorId !== operatorId;
      const oldOperatorId = request.operatorId;

      request.operatorId = operatorId;
      request.operatorName = operator.name;
      if (request.status === "REQUESTED") {
        request.status = "APPROVED";
      }
      request.timeline.push({
        status: request.status,
        note: isReassign
          ? `Reassigned to operator ${operator.name}`
          : `Approved and assigned to operator ${operator.name}`,
      });
      await request.save();

      await notify(
        request.customerId,
        "Request approved",
        `Your request ${request.requestNumber} was approved. Operator ${operator.name} will collect your waste.`,
        request._id.toString(),
      );
      await notify(
        operatorId,
        "New pickup assigned",
        `Request ${request.requestNumber} in ${request.areaName} was assigned to you.`,
        request._id.toString(),
      );
      if (isReassign && oldOperatorId) {
        await notify(
          oldOperatorId,
          "Request reassigned",
          `Request ${request.requestNumber} was reassigned to another operator.`,
          request._id.toString(),
        );
      }

      res.send(request);
    } catch (error) {
      res.status(500).send({ message: "Failed to approve request" });
    }
  },
);

// reject request (admin)
app.patch(
  "/api/admin/requests/:id/reject",
  verifyToken,
  requireAdmin,
  async (req, res) => {
    try {
      const { reason } = req.body;
      if (!reason || !reason.trim()) {
        return res
          .status(400)
          .send({ message: "Rejection reason is required" });
      }

      const request = await CollectionRequest.findById(req.params.id);
      if (!request)
        return res.status(404).send({ message: "Request not found" });

      if (!["REQUESTED", "APPROVED", "SCHEDULED"].includes(request.status)) {
        return res
          .status(400)
          .send({ message: "This request can no longer be rejected" });
      }

      request.status = "REJECTED";
      request.rejectionReason = reason.trim();
      request.timeline.push({
        status: "REJECTED",
        note: reason.trim(),
      });
      await request.save();

      await notify(
        request.customerId,
        "Request rejected",
        `Your request ${request.requestNumber} was rejected. Reason: ${reason.trim()}`,
        request._id.toString(),
      );
      if (request.operatorId) {
        await notify(
          request.operatorId,
          "Request rejected",
          `Request ${request.requestNumber} was rejected by admin.`,
          request._id.toString(),
        );
      }

      res.send(request);
    } catch (error) {
      res.status(500).send({ message: "Failed to reject request" });
    }
  },
);

// ---------- operator request routes ----------
const requireOperator = (req, res, next) => {
  if (req.user.role !== "operator") {
    return res.status(403).send({ message: "Operator access only" });
  }
  next();
};

// get assigned requests (operator)
app.get(
  "/api/operator/requests",
  verifyToken,
  requireOperator,
  async (req, res) => {
    try {
      const { search = "", status = "" } = req.query;
      const query = { operatorId: req.user.id };
      if (status) query.status = status;
      if (search) {
        query.$or = [
          { requestNumber: { $regex: search, $options: "i" } },
          { customerName: { $regex: search, $options: "i" } },
        ];
      }
      const requests = await CollectionRequest.find(query).sort({
        createdAt: -1,
      });
      res.send(requests);
    } catch (error) {
      res.status(500).send({ message: "Failed to load requests" });
    }
  },
);

// get one assigned request (operator)
app.get(
  "/api/operator/requests/:id",
  verifyToken,
  requireOperator,
  async (req, res) => {
    try {
      const request = await CollectionRequest.findOne({
        _id: req.params.id,
        operatorId: req.user.id,
      });
      if (!request)
        return res.status(404).send({ message: "Request not found" });
      res.send(request);
    } catch (error) {
      res.status(500).send({ message: "Failed to load request" });
    }
  },
);

// confirm schedule (operator)
app.patch(
  "/api/operator/requests/:id/schedule",
  verifyToken,
  requireOperator,
  async (req, res) => {
    try {
      const { scheduledDate, scheduledTimeSlot } = req.body;
      if (!scheduledDate || !scheduledTimeSlot) {
        return res
          .status(400)
          .send({ message: "Date and time slot are required" });
      }

      const request = await CollectionRequest.findOne({
        _id: req.params.id,
        operatorId: req.user.id,
      });
      if (!request)
        return res.status(404).send({ message: "Request not found" });

      if (!["APPROVED", "SCHEDULED"].includes(request.status)) {
        return res
          .status(400)
          .send({ message: "This request cannot be scheduled now" });
      }

      request.scheduledDate = scheduledDate;
      request.scheduledTimeSlot = scheduledTimeSlot;
      request.status = "SCHEDULED";
      request.timeline.push({
        status: "SCHEDULED",
        note: `Pickup scheduled for ${new Date(
          scheduledDate,
        ).toLocaleDateString()}, ${scheduledTimeSlot}`,
      });
      await request.save();

      await notify(
        request.customerId,
        "Pickup scheduled",
        `Your pickup ${request.requestNumber} is scheduled for ${new Date(
          scheduledDate,
        ).toLocaleDateString()}, ${scheduledTimeSlot}.`,
        request._id.toString(),
      );

      res.send(request);
    } catch (error) {
      res.status(500).send({ message: "Failed to schedule pickup" });
    }
  },
);

// record collection (operator)
app.patch(
  "/api/operator/requests/:id/collect",
  verifyToken,
  requireOperator,
  async (req, res) => {
    try {
      const { items, collectionProofImage, operatorNotes } = req.body;
      if (!items || items.length === 0) {
        return res
          .status(400)
          .send({ message: "Enter actual weight for every category" });
      }

      const request = await CollectionRequest.findOne({
        _id: req.params.id,
        operatorId: req.user.id,
      });
      if (!request)
        return res.status(404).send({ message: "Request not found" });

      if (request.status !== "SCHEDULED") {
        return res
          .status(400)
          .send({ message: "Schedule the pickup before collecting" });
      }

      let finalFee = 0;
      for (const requestItem of request.items) {
        const collected = items.find(
          (item) => item.itemId === requestItem._id.toString(),
        );
        const actualKg = Number(collected?.actualKg);
        if (!actualKg || actualKg <= 0) {
          return res.status(400).send({
            message: `Enter actual kg for ${requestItem.categoryName}`,
          });
        }
        requestItem.actualKg = actualKg;
        finalFee += actualKg * requestItem.pricePerKg;
      }

      request.finalFee = finalFee;
      request.collectedAt = new Date();
      request.collectionProofImage = collectionProofImage || "";
      request.operatorNotes = operatorNotes || "";
      request.status = "AWAITING_PAYMENT";
      request.timeline.push({
        status: "COLLECTED",
        note: "Waste collected by operator",
      });
      request.timeline.push({
        status: "AWAITING_PAYMENT",
        note: `Final amount ৳${finalFee} is ready for payment`,
      });
      await request.save();

      await notify(
        request.customerId,
        "Waste collected",
        `Your waste for ${request.requestNumber} was collected. Please pay ৳${finalFee}.`,
        request._id.toString(),
      );
      await notifyAdmins(
        "Waste collected",
        `Request ${request.requestNumber} was collected. Final amount ৳${finalFee}.`,
        request._id.toString(),
      );

      res.send(request);
    } catch (error) {
      res.status(500).send({ message: "Failed to record collection" });
    }
  },
);

// ---------- payment model ----------
const paymentSchema = new mongoose.Schema(
  {
    requestId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    requestNumber: { type: String, required: true },
    customerId: { type: String, required: true, index: true },
    customerName: { type: String, required: true },
    customerEmail: { type: String, required: true },
    transactionId: { type: String, required: true, unique: true },
    validationId: { type: String, default: "" },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "BDT" },
    method: { type: String, default: "SSLCommerz" },
    status: {
      type: String,
      enum: ["PENDING", "PAID", "FAILED", "CANCELLED"],
      default: "PENDING",
    },
    gatewayResponse: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: true },
);

const Payment =
  mongoose.models.Payment || mongoose.model("Payment", paymentSchema);

const sslBaseUrl =
  process.env.SSLCOMMERZ_BASE_URL || "https://sandbox.sslcommerz.com";
const serverUrl = process.env.SERVER_URL || "http://localhost:5000";

const markPaymentPaid = async (payment, validationData) => {
  if (payment.status === "PAID") return payment;

  payment.status = "PAID";
  payment.validationId = validationData.val_id || payment.validationId;
  payment.method = validationData.card_type || "SSLCommerz";
  payment.gatewayResponse = validationData;
  await payment.save();

  const request = await CollectionRequest.findById(payment.requestId);
  if (request && request.paymentStatus !== "PAID") {
    request.paymentStatus = "PAID";
    request.status = "PAID";
    request.timeline.push({
      status: "PAID",
      note: `Payment of ৳${payment.amount} completed`,
    });
    await request.save();

    await notify(
      request.customerId,
      "Payment successful",
      `Payment for ${request.requestNumber} is complete. Thank you!`,
      request._id.toString(),
    );
    if (request.operatorId) {
      await notify(
        request.operatorId,
        "Payment received",
        `Request ${request.requestNumber} is paid. You can record recycling now.`,
        request._id.toString(),
      );
    }
    await notifyAdmins(
      "Payment received",
      `Request ${request.requestNumber} payment of ৳${payment.amount} received.`,
      request._id.toString(),
    );
  }
  return payment;
};

const validateSslPayment = async (valId) => {
  const params = new URLSearchParams({
    val_id: valId,
    store_id: process.env.SSLCOMMERZ_STORE_ID,
    store_passwd: process.env.SSLCOMMERZ_STORE_PASSWD,
    format: "json",
  });
  const res = await fetch(
    `${sslBaseUrl}/validator/api/validationserverAPI.php?${params.toString()}`,
  );
  return res.json();
};

// create payment session (customer)
app.post(
  "/api/customer/payments/init",
  verifyToken,
  requireCustomer,
  async (req, res) => {
    try {
      const { requestId } = req.body;
      const request = await CollectionRequest.findOne({
        _id: requestId,
        customerId: req.user.id,
      });
      if (!request)
        return res.status(404).send({ message: "Request not found" });
      if (request.status !== "AWAITING_PAYMENT" || !request.finalFee) {
        return res
          .status(400)
          .send({ message: "This request is not waiting for payment" });
      }
      if (request.paymentStatus === "PAID") {
        return res
          .status(400)
          .send({ message: "This request is already paid" });
      }

      const transactionId = `RR${Date.now()}`;
      const payment = await Payment.create({
        requestId: request._id,
        requestNumber: request.requestNumber,
        customerId: req.user.id,
        customerName: req.user.name,
        customerEmail: req.user.email,
        transactionId,
        amount: request.finalFee,
      });

      const formData = new URLSearchParams({
        store_id: process.env.SSLCOMMERZ_STORE_ID,
        store_passwd: process.env.SSLCOMMERZ_STORE_PASSWD,
        total_amount: String(request.finalFee),
        currency: "BDT",
        tran_id: transactionId,
        success_url: `${serverUrl}/api/payments/sslcommerz/success`,
        fail_url: `${serverUrl}/api/payments/sslcommerz/fail`,
        cancel_url: `${serverUrl}/api/payments/sslcommerz/cancel`,
        ipn_url: `${serverUrl}/api/payments/sslcommerz/ipn`,
        shipping_method: "NO",
        product_name: `Waste collection ${request.requestNumber}`,
        product_category: "Waste Collection",
        product_profile: "general",
        cus_name: req.user.name,
        cus_email: req.user.email,
        cus_add1: request.pickupAddress,
        cus_city: request.areaName,
        cus_postcode: "1000",
        cus_country: "Bangladesh",
        cus_phone: req.user.phone || "01700000000",
      });

      const gatewayRes = await fetch(`${sslBaseUrl}/gwprocess/v4/api.php`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: formData,
      });
      const gatewayData = await gatewayRes.json();

      if (gatewayData.status !== "SUCCESS" || !gatewayData.GatewayPageURL) {
        payment.status = "FAILED";
        payment.gatewayResponse = gatewayData;
        await payment.save();
        return res.status(400).send({
          message: gatewayData.failedreason || "Payment session failed",
        });
      }

      request.paymentStatus = "PENDING";
      await request.save();

      res.send({ gatewayUrl: gatewayData.GatewayPageURL, transactionId });
    } catch (error) {
      res.status(500).send({ message: "Failed to start payment" });
    }
  },
);

// sslcommerz success callback
app.post("/api/payments/sslcommerz/success", async (req, res) => {
  try {
    const { tran_id, val_id } = req.body;
    const payment = await Payment.findOne({ transactionId: tran_id });
    if (!payment)
      return res.redirect(`${clientUrl}/dashboard/payments?result=failed`);

    if (payment.status !== "PAID" && val_id) {
      const validation = await validateSslPayment(val_id);
      const validStatus = ["VALID", "VALIDATED"].includes(validation.status);
      const validAmount = Number(validation.amount) === Number(payment.amount);
      const validTran = validation.tran_id === payment.transactionId;

      if (validStatus && validAmount && validTran) {
        await markPaymentPaid(payment, validation);
      } else {
        payment.status = "FAILED";
        payment.gatewayResponse = validation;
        await payment.save();
        await CollectionRequest.findByIdAndUpdate(payment.requestId, {
          paymentStatus: "FAILED",
        });
      }
    }

    const result = payment.status === "PAID" ? "success" : "failed";
    res.redirect(`${clientUrl}/dashboard/payments?result=${result}`);
  } catch (error) {
    res.redirect(`${clientUrl}/dashboard/payments?result=failed`);
  }
});

// sslcommerz fail callback
app.post("/api/payments/sslcommerz/fail", async (req, res) => {
  try {
    const payment = await Payment.findOne({ transactionId: req.body.tran_id });
    if (payment && payment.status !== "PAID") {
      payment.status = "FAILED";
      payment.gatewayResponse = req.body;
      await payment.save();
      await CollectionRequest.findByIdAndUpdate(payment.requestId, {
        paymentStatus: "FAILED",
      });
    }
  } catch (error) {}
  res.redirect(`${clientUrl}/dashboard/payments?result=failed`);
});

// sslcommerz cancel callback
app.post("/api/payments/sslcommerz/cancel", async (req, res) => {
  try {
    const payment = await Payment.findOne({ transactionId: req.body.tran_id });
    if (payment && payment.status !== "PAID") {
      payment.status = "CANCELLED";
      payment.gatewayResponse = req.body;
      await payment.save();
      await CollectionRequest.findByIdAndUpdate(payment.requestId, {
        paymentStatus: "UNPAID",
      });
    }
  } catch (error) {}
  res.redirect(`${clientUrl}/dashboard/payments?result=cancelled`);
});

// sslcommerz IPN
app.post("/api/payments/sslcommerz/ipn", async (req, res) => {
  try {
    const { tran_id, val_id, status } = req.body;
    const payment = await Payment.findOne({ transactionId: tran_id });
    if (payment && payment.status !== "PAID" && val_id && status === "VALID") {
      const validation = await validateSslPayment(val_id);
      if (
        ["VALID", "VALIDATED"].includes(validation.status) &&
        Number(validation.amount) === Number(payment.amount) &&
        validation.tran_id === payment.transactionId
      ) {
        await markPaymentPaid(payment, validation);
      }
    }
    res.send({ message: "IPN received" });
  } catch (error) {
    res.status(500).send({ message: "IPN failed" });
  }
});

// get my payments (customer)
app.get(
  "/api/customer/payments",
  verifyToken,
  requireCustomer,
  async (req, res) => {
    try {
      const payments = await Payment.find({ customerId: req.user.id }).sort({
        createdAt: -1,
      });
      res.send(payments);
    } catch (error) {
      res.status(500).send({ message: "Failed to load payments" });
    }
  },
);

// customer dashboard stats
app.get(
  "/api/customer/stats",
  verifyToken,
  requireCustomer,
  async (req, res) => {
    try {
      const requests = await CollectionRequest.find({
        customerId: req.user.id,
      }).sort({ createdAt: -1 });

      const payments = await Payment.find({
        customerId: req.user.id,
        status: "PAID",
      });

      const totalWasteCollected = requests.reduce(
        (total, request) =>
          total +
          request.items.reduce((sum, item) => sum + (item.actualKg || 0), 0),
        0,
      );

      const statusCounts = {};
      for (const request of requests) {
        statusCounts[request.status] = (statusCounts[request.status] || 0) + 1;
      }

      res.send({
        totalRequests: requests.length,
        pendingRequests: requests.filter((r) =>
          ["REQUESTED", "APPROVED"].includes(r.status),
        ).length,
        scheduledPickups: requests.filter((r) => r.status === "SCHEDULED")
          .length,
        completedCollections: requests.filter((r) =>
          ["PAID", "COMPLETED"].includes(r.status),
        ).length,
        totalWasteCollected,
        totalAmountPaid: payments.reduce((sum, p) => sum + p.amount, 0),
        statusCounts,
        recentRequests: requests.slice(0, 5),
      });
    } catch (error) {
      res.status(500).send({ message: "Failed to load dashboard stats" });
    }
  },
);

// ---------- recycling center model ----------
const recyclingCenterSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    address: { type: String, default: "" },
    areaName: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

const RecyclingCenter =
  mongoose.models.RecyclingCenter ||
  mongoose.model("RecyclingCenter", recyclingCenterSchema);

const seedRecyclingCenters = [
  {
    name: "Mirpur Recycling Hub",
    address: "Mirpur 10, Dhaka",
    areaName: "Mirpur",
  },
  {
    name: "Uttara Green Center",
    address: "Sector 7, Uttara, Dhaka",
    areaName: "Uttara",
  },
  {
    name: "Dhanmondi Eco Plant",
    address: "Road 27, Dhanmondi, Dhaka",
    areaName: "Dhanmondi",
  },
  {
    name: "Jatrabari Recycling Yard",
    address: "Jatrabari, Dhaka",
    areaName: "Jatrabari",
  },
  { name: "Badda Resource Center", address: "Badda, Dhaka", areaName: "Badda" },
];

app.get("/api/seed/recycling-centers", async (req, res) => {
  try {
    for (const center of seedRecyclingCenters) {
      await RecyclingCenter.updateOne(
        { name: center.name },
        { $set: { ...center, isActive: true } },
        { upsert: true },
      );
    }
    res.send({
      message: `${seedRecyclingCenters.length} recycling centers seeded`,
    });
  } catch (error) {
    res.status(500).send({ message: "Seed failed", error: error.message });
  }
});

app.get("/api/recycling-centers", verifyToken, async (req, res) => {
  try {
    const centers = await RecyclingCenter.find({ isActive: true }).sort({
      createdAt: 1,
    });
    res.send(centers);
  } catch (error) {
    res.status(500).send({ message: "Failed to load recycling centers" });
  }
});

// admin recycling centers
app.get(
  "/api/admin/recycling-centers",
  verifyToken,
  requireAdmin,
  async (req, res) => {
    try {
      res.send(await RecyclingCenter.find().sort({ createdAt: 1 }));
    } catch (error) {
      res.status(500).send({ message: "Failed to load recycling centers" });
    }
  },
);

app.post(
  "/api/admin/recycling-centers",
  verifyToken,
  requireAdmin,
  async (req, res) => {
    try {
      const { name, address, areaName, isActive } = req.body;
      if (!name) return res.status(400).send({ message: "Name is required" });
      const exists = await RecyclingCenter.findOne({ name: name.trim() });
      if (exists) {
        return res
          .status(400)
          .send({ message: "A center with this name already exists" });
      }
      const center = await RecyclingCenter.create({
        name: name.trim(),
        address: address || "",
        areaName: areaName || "",
        isActive: isActive !== false,
      });
      res.status(201).send(center);
    } catch (error) {
      res.status(500).send({ message: "Failed to create recycling center" });
    }
  },
);

app.patch(
  "/api/admin/recycling-centers/:id",
  verifyToken,
  requireAdmin,
  async (req, res) => {
    try {
      const { name, address, areaName, isActive } = req.body;
      const center = await RecyclingCenter.findByIdAndUpdate(
        req.params.id,
        {
          ...(name && { name: name.trim() }),
          ...(address !== undefined && { address }),
          ...(areaName !== undefined && { areaName }),
          ...(isActive !== undefined && { isActive }),
        },
        { new: true, runValidators: true },
      );
      if (!center) return res.status(404).send({ message: "Center not found" });
      res.send(center);
    } catch (error) {
      res.status(500).send({ message: "Failed to update recycling center" });
    }
  },
);

app.delete(
  "/api/admin/recycling-centers/:id",
  verifyToken,
  requireAdmin,
  async (req, res) => {
    try {
      const used = await CollectionRequest.exists({
        recyclingCenterId: req.params.id,
      });
      if (used) {
        return res.status(400).send({
          message:
            "This center is used in recycling records. Deactivate it instead.",
        });
      }
      const center = await RecyclingCenter.findByIdAndDelete(req.params.id);
      if (!center) return res.status(404).send({ message: "Center not found" });
      res.send({ message: "Recycling center deleted" });
    } catch (error) {
      res.status(500).send({ message: "Failed to delete recycling center" });
    }
  },
);

// ---------- operator recycling routes ----------
// paid requests waiting for recycling (operator)
app.get(
  "/api/operator/recycling",
  verifyToken,
  requireOperator,
  async (req, res) => {
    try {
      const requests = await CollectionRequest.find({
        operatorId: req.user.id,
        status: { $in: ["PAID", "COMPLETED"] },
      }).sort({ createdAt: -1 });
      res.send(requests);
    } catch (error) {
      res.status(500).send({ message: "Failed to load recycling requests" });
    }
  },
);

// record recycling (operator)
app.patch(
  "/api/operator/requests/:id/recycling",
  verifyToken,
  requireOperator,
  async (req, res) => {
    try {
      const { items, recyclingCenterId, processingNotes } = req.body;
      if (!items || items.length === 0) {
        return res
          .status(400)
          .send({ message: "Enter recycling weight for every category" });
      }

      const request = await CollectionRequest.findOne({
        _id: req.params.id,
        operatorId: req.user.id,
      });
      if (!request)
        return res.status(404).send({ message: "Request not found" });
      if (request.status !== "PAID") {
        return res
          .status(400)
          .send({ message: "Only paid requests can be recycled" });
      }

      for (const requestItem of request.items) {
        const record = items.find(
          (item) => item.itemId === requestItem._id.toString(),
        );
        const recyclableKg = Number(record?.recyclableKg);
        const nonRecyclableKg = Number(record?.nonRecyclableKg);

        if (
          Number.isNaN(recyclableKg) ||
          Number.isNaN(nonRecyclableKg) ||
          recyclableKg < 0 ||
          nonRecyclableKg < 0
        ) {
          return res.status(400).send({
            message: `Enter valid recycling weight for ${requestItem.categoryName}`,
          });
        }

        const total = recyclableKg + nonRecyclableKg;
        if (Math.abs(total - (requestItem.actualKg || 0)) > 0.01) {
          return res.status(400).send({
            message: `${requestItem.categoryName}: recyclable + non-recyclable must equal ${requestItem.actualKg} kg`,
          });
        }

        requestItem.recyclableKg = recyclableKg;
        requestItem.nonRecyclableKg = nonRecyclableKg;
        requestItem.recyclingStatus = "PROCESSED";
      }

      if (recyclingCenterId) {
        const center = await RecyclingCenter.findOne({
          _id: recyclingCenterId,
          isActive: true,
        });
        if (!center) {
          return res
            .status(400)
            .send({ message: "Selected recycling center is not available" });
        }
        request.recyclingCenterId = center._id.toString();
        request.recyclingCenterName = center.name;
      }

      request.processingNotes = processingNotes || "";
      request.status = "COMPLETED";
      request.timeline.push({
        status: "COMPLETED",
        note: "Waste recycled and request completed",
      });
      await request.save();

      await notify(
        request.customerId,
        "Recycling completed",
        `Your waste for ${request.requestNumber} has been recycled. Thank you for keeping the city clean!`,
        request._id.toString(),
      );
      await notifyAdmins(
        "Recycling completed",
        `Request ${request.requestNumber} recycling is complete.`,
        request._id.toString(),
      );

      res.send(request);
    } catch (error) {
      res.status(500).send({ message: "Failed to record recycling" });
    }
  },
);

// admin dashboard stats with aggregation
app.get("/api/admin/stats", verifyToken, requireAdmin, async (req, res) => {
  try {
    const db = mongoose.connection.db;
    const users = await db.collection("user").find({}).toArray();
    const requests = await CollectionRequest.find({}).sort({ createdAt: -1 });
    const payments = await Payment.find({ status: "PAID" });

    const totalWasteCollected = requests.reduce(
      (total, r) =>
        total + r.items.reduce((sum, i) => sum + (i.actualKg || 0), 0),
      0,
    );
    const totalRecycled = requests.reduce(
      (total, r) =>
        total + r.items.reduce((sum, i) => sum + (i.recyclableKg || 0), 0),
      0,
    );
    const totalNonRecycled = requests.reduce(
      (total, r) =>
        total + r.items.reduce((sum, i) => sum + (i.nonRecyclableKg || 0), 0),
      0,
    );

    // aggregation: waste by category
    const categoryStats = await CollectionRequest.aggregate([
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.categoryName",
          totalKg: { $sum: { $ifNull: ["$items.actualKg", 0] } },
          recyclableKg: { $sum: { $ifNull: ["$items.recyclableKg", 0] } },
          nonRecyclableKg: {
            $sum: { $ifNull: ["$items.nonRecyclableKg", 0] },
          },
          requests: { $sum: 1 },
        },
      },
      { $sort: { totalKg: -1 } },
    ]);

    // aggregation: monthly requests
    const monthlyRequests = await CollectionRequest.aggregate([
      {
        $group: {
          _id: {
            year: { $year: "$createdAt" },
            month: { $month: "$createdAt" },
          },
          requests: { $sum: 1 },
        },
      },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
    ]);

    // aggregation: monthly revenue
    const monthlyRevenue = await Payment.aggregate([
      { $match: { status: "PAID" } },
      {
        $group: {
          _id: {
            year: { $year: "$createdAt" },
            month: { $month: "$createdAt" },
          },
          revenue: { $sum: "$amount" },
        },
      },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
    ]);

    // aggregation: area-wise statistics
    const areaStats = await CollectionRequest.aggregate([
      {
        $group: {
          _id: "$areaName",
          requests: { $sum: 1 },
          revenue: { $sum: { $ifNull: ["$finalFee", 0] } },
        },
      },
      { $sort: { requests: -1 } },
    ]);

    // aggregation: recycling center performance
    const centerStats = await CollectionRequest.aggregate([
      { $match: { recyclingCenterName: { $ne: "" } } },
      { $unwind: "$items" },
      {
        $group: {
          _id: "$recyclingCenterName",
          recycledKg: { $sum: { $ifNull: ["$items.recyclableKg", 0] } },
          nonRecyclableKg: {
            $sum: { $ifNull: ["$items.nonRecyclableKg", 0] },
          },
        },
      },
      { $sort: { recycledKg: -1 } },
    ]);

    // aggregation: request status distribution
    const statusStats = await CollectionRequest.aggregate([
      { $group: { _id: "$status", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);

    res.send({
      totalCustomers: users.filter((u) => u.role === "customer").length,
      totalOperators: users.filter((u) => u.role === "operator").length,
      totalRequests: requests.length,
      pendingRequests: requests.filter((r) => r.status === "REQUESTED").length,
      scheduledPickups: requests.filter((r) => r.status === "SCHEDULED").length,
      completedRequests: requests.filter((r) => r.status === "COMPLETED")
        .length,
      totalWasteCollected,
      totalRecycled,
      totalNonRecycled,
      totalRevenue: payments.reduce((sum, p) => sum + p.amount, 0),
      categoryStats,
      monthlyRequests,
      monthlyRevenue,
      areaStats,
      centerStats,
      statusStats,
      recentRequests: requests.slice(0, 5),
    });
  } catch (error) {
    res.status(500).send({ message: "Failed to load admin stats" });
  }
});

// operator dashboard stats
app.get(
  "/api/operator/stats",
  verifyToken,
  requireOperator,
  async (req, res) => {
    try {
      const requests = await CollectionRequest.find({
        operatorId: req.user.id,
      }).sort({ createdAt: -1 });

      const categoryMap = {};
      let totalCollectedKg = 0;
      for (const request of requests) {
        for (const item of request.items) {
          totalCollectedKg += item.actualKg || 0;
          categoryMap[item.categoryName] =
            (categoryMap[item.categoryName] || 0) + (item.actualKg || 0);
        }
      }

      res.send({
        totalAssigned: requests.length,
        newAssigned: requests.filter((r) => r.status === "APPROVED").length,
        scheduled: requests.filter((r) => r.status === "SCHEDULED").length,
        collected: requests.filter((r) =>
          ["COLLECTED", "AWAITING_PAYMENT"].includes(r.status),
        ).length,
        completed: requests.filter((r) =>
          ["PAID", "COMPLETED"].includes(r.status),
        ).length,
        totalCollectedKg,
        categoryStats: Object.entries(categoryMap).map(([name, totalKg]) => ({
          _id: name,
          totalKg,
        })),
        recentRequests: requests.slice(0, 5),
      });
    } catch (error) {
      res.status(500).send({ message: "Failed to load operator stats" });
    }
  },
);

// profile routes (all roles)
app.get("/api/profile", verifyToken, async (req, res) => {
  try {
    const db = mongoose.connection.db;
    const user = await db
      .collection("user")
      .findOne({ _id: new mongoose.Types.ObjectId(req.user.id) });
    if (!user) return res.status(404).send({ message: "User not found" });
    res.send({
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      phone: user.phone || "",
      image: user.image || "",
      role: user.role || "customer",
      createdAt: user.createdAt,
    });
  } catch (error) {
    res.status(500).send({ message: "Failed to load profile" });
  }
});

app.patch("/api/profile", verifyToken, async (req, res) => {
  try {
    const { name, phone, image } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).send({ message: "Name is required" });
    }
    const db = mongoose.connection.db;
    await db.collection("user").updateOne(
      { _id: new mongoose.Types.ObjectId(req.user.id) },
      {
        $set: {
          name: name.trim(),
          phone: phone || "",
          image: image || "",
          updatedAt: new Date(),
        },
      },
    );
    res.send({ message: "Profile updated" });
  } catch (error) {
    res.status(500).send({ message: "Failed to update profile" });
  }
});

//
// ---------- AI assistant ----------
app.post("/api/ai/chat", verifyToken, async (req, res) => {
  try {
    const { message, history } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).send({ message: "Write a message first" });
    }
    if (!process.env.GEMINI_API_KEY) {
      return res
        .status(500)
        .send({ message: "AI assistant is not configured yet" });
    }

    const categories = await Category.find({ isActive: true }).sort({
      createdAt: 1,
    });
    const categoryInfo = categories
      .map(
        (c) =>
          `- ${c.name}: ৳${c.pricePerKg}/kg. ${c.description} Accepted: ${c.acceptedExamples.join(", ")}`,
      )
      .join("\n");

    const systemInstruction = `You are the RenewRoute Assistant, a friendly waste-management helper for RenewRoute, a smart waste collection and recycling platform in Dhaka, Bangladesh.

RenewRoute waste categories and prices:
${categoryInfo}

How RenewRoute works:
1. Customer requests a pickup from the dashboard and chooses waste categories with estimated weight.
2. Admin approves the request and assigns an operator.
3. The operator confirms the pickup date and time, then collects the waste and records the actual weight.
4. The final amount is calculated from actual weight multiplied by the price per kilogram.
5. Customer pays online through SSLCommerz.
6. The operator records recyclable and non-recyclable weight, and the request is completed.

Your job:
- Explain waste categories and suggest the right category for an item.
- Explain how plastic, paper, glass, metal, e-waste and organic waste are recycled.
- Explain accepted waste, the request process and the collection process.
- Give practical waste-reduction and home sorting tips.
- Answer general recycling and environment questions.

Rules:
- Keep answers short, simple and friendly. Use bullet points when helpful.
- Reply in the same language the user writes in (English or Bengali).
- Never invent collection records, payment information, request status or platform statistics. If asked about personal records, tell the user to check their dashboard.
- If a question is not about waste, recycling or RenewRoute, politely say you can only help with waste and recycling topics.
- Write plain text only. Never use markdown symbols like ** or #.`;

    const contents = [];
    if (Array.isArray(history)) {
      for (const item of history.slice(-10)) {
        if (item?.role && item?.text) {
          contents.push({
            role: item.role === "assistant" ? "model" : "user",
            parts: [{ text: String(item.text) }],
          });
        }
      }
    }
    contents.push({ role: "user", parts: [{ text: message.trim() }] });

    const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": process.env.GEMINI_API_KEY,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents,
        }),
      },
    );

    const data = await geminiRes.json();
    if (!geminiRes.ok) {
      console.error("Gemini error:", data);
      return res
        .status(502)
        .send({ message: "AI assistant is busy. Please try again." });
    }

    const reply =
      data.candidates?.[0]?.content?.parts
        ?.map((part) => part.text || "")
        .join("")
        .trim() || "Sorry, I could not answer that. Please try again.";

    res.send({ reply });
  } catch (error) {
    console.error("AI chat error:", error);
    res.status(500).send({ message: "AI assistant failed. Please try again." });
  }
});

// ---------- review model ----------
const reviewSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    email: { type: String, required: true },
    image: { type: String, default: "" },
    area: { type: String, default: "" },
    rating: { type: Number, required: true, min: 1, max: 5 },
    message: { type: String, required: true, trim: true },
  },
  { timestamps: true },
);

const Review = mongoose.models.Review || mongoose.model("Review", reviewSchema);

app.get("/api/reviews", async (req, res) => {
  try {
    const reviews = await Review.find({ rating: { $gte: 4 } })
      .sort({ createdAt: -1 })
      .limit(20);
    res.send(reviews);
  } catch (error) {
    res.status(500).send({ message: "Failed to load reviews" });
  }
});

app.post("/api/reviews", verifyToken, requireCustomer, async (req, res) => {
  try {
    const { rating, message, area } = req.body;
    const star = Number(rating);
    if (!star || star < 1 || star > 5) {
      return res.status(400).send({ message: "Select a star rating" });
    }
    if (!message || !message.trim()) {
      return res.status(400).send({ message: "Write your review" });
    }
    const db = mongoose.connection.db;
    const user = await db
      .collection("user")
      .findOne({ _id: new mongoose.Types.ObjectId(req.user.id) });
    const review = await Review.create({
      userId: req.user.id,
      name: req.user.name,
      email: req.user.email,
      image: user?.image || "",
      area: area || "",
      rating: star,
      message: message.trim(),
    });
    res.status(201).send(review);
  } catch (error) {
    res.status(500).send({ message: "Failed to save review" });
  }
});

// seed sample reviews
app.get("/api/seed/reviews", async (req, res) => {
  try {
    const samples = [
      {
        name: "Rahim Uddin",
        email: "rahim@example.com",
        area: "Mirpur, Dhaka",
        rating: 5,
        message:
          "Pickup was on time. The operator weighed everything in front of me, no cheating. Got 180 taka for old newspapers and bottles.",
      },
      {
        name: "Fatema Akter",
        email: "fatema@example.com",
        area: "Uttara, Dhaka",
        rating: 5,
        message:
          "I used to throw plastic bottles in the dustbin. Now I keep them in a bag and book a pickup once a month. Very easy.",
      },
      {
        name: "Tanvir Hasan",
        email: "tanvir@example.com",
        area: "Dhanmondi, Dhaka",
        rating: 4,
        message:
          "Good service overall. Sometimes the pickup comes a bit late, but they always call before coming. Payment through bKash was smooth.",
      },
      {
        name: "Sharmin Sultana",
        email: "sharmin@example.com",
        area: "Badda, Dhaka",
        rating: 5,
        message:
          "Old batteries and chargers were lying in my drawer for years. Finally a safe way to hand them over. Thank you RenewRoute.",
      },
      {
        name: "Ariful Islam",
        email: "ariful@example.com",
        area: "Jatrabari, Dhaka",
        rating: 4,
        message:
          "Booked for metal scraps from our shop. Rate was fair and the final amount matched the weight exactly.",
      },
      {
        name: "Nusrat Jahan",
        email: "nusrat@example.com",
        area: "Khilgaon, Dhaka",
        rating: 5,
        message:
          "The website is simple, even my mother can book a pickup. Seeing how much was recycled made us happy.",
      },
    ];
    for (const sample of samples) {
      await Review.updateOne(
        { email: sample.email, message: sample.message },
        { $set: { userId: "seed", image: "", ...sample } },
        { upsert: true },
      );
    }
    res.send({ message: `${samples.length} sample reviews seeded` });
  } catch (error) {
    res.status(500).send({ message: "Seed failed", error: error.message });
  }
});

// cancel request (admin)
app.patch(
  "/api/admin/requests/:id/cancel",
  verifyToken,
  requireAdmin,
  async (req, res) => {
    try {
      const request = await CollectionRequest.findById(req.params.id);
      if (!request) {
        return res.status(404).send({ message: "Request not found" });
      }
      if (!["REQUESTED", "APPROVED", "SCHEDULED"].includes(request.status)) {
        return res.status(400).send({
          message: "This request can no longer be cancelled",
        });
      }
      request.status = "CANCELLED";
      request.timeline.push({
        status: "CANCELLED",
        note: "Request cancelled by admin",
        at: new Date(),
      });
      await request.save();
      await notify(
        request.customerId,
        "Request cancelled",
        `Your request ${request.requestNumber} was cancelled by admin.`,
        request._id,
      );
      if (request.operatorId) {
        await notify(
          request.operatorId,
          "Request cancelled",
          `Request ${request.requestNumber} was cancelled by admin.`,
          request._id,
        );
      }
      res.send(request);
    } catch (error) {
      res.status(500).send({ message: "Failed to cancel request" });
    }
  },
);

// operator details with statistics (admin)
app.get(
  "/api/admin/operators/:id/details",
  verifyToken,
  requireAdmin,
  async (req, res) => {
    try {
      const operator = await mongoose.connection.db.collection("user").findOne({
        _id: new mongoose.Types.ObjectId(req.params.id),
        role: "operator",
      });
      if (!operator) {
        return res.status(404).send({ message: "Operator not found" });
      }
      const requests = await CollectionRequest.find({
        operatorId: req.params.id,
      }).sort({ createdAt: -1 });
      const stats = {
        totalAssigned: requests.length,
        scheduled: requests.filter((r) => r.status === "SCHEDULED").length,
        collected: requests.filter((r) =>
          ["AWAITING_PAYMENT", "PAID", "COMPLETED"].includes(r.status),
        ).length,
        completed: requests.filter((r) => r.status === "COMPLETED").length,
        totalCollectedKg: requests.reduce(
          (total, r) =>
            total +
            r.items.reduce((sum, item) => sum + (item.actualKg || 0), 0),
          0,
        ),
        totalRevenue: requests.reduce(
          (total, r) =>
            total + (r.paymentStatus === "PAID" ? r.finalFee || 0 : 0),
          0,
        ),
      };
      res.send({
        operator: {
          _id: operator._id.toString(),
          name: operator.name,
          email: operator.email,
          phone: operator.phone || "",
          image: operator.image || "",
          isActive: operator.isActive !== false,
          createdAt: operator.createdAt,
        },
        stats,
        requests,
      });
    } catch (error) {
      res.status(500).send({ message: "Failed to load operator details" });
    }
  },
);

//  END OF ROUTES
if (!process.env.VERCEL) {
  app.listen(port, () => {
    console.log(`RenewRoute server running on port ${port}`);
  });
}

export default app;
