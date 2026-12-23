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

// database connection
mongoose
  .connect(process.env.MONGODB_URI, { dbName: "RenewRoute" })
  .then(() => console.log("MongoDB connected"))
  .catch((error) => console.log("MongoDB connection error:", error.message));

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
app.delete(
  "/api/admin/areas/:id",
  verifyToken,
  requireAdmin,
  async (req, res) => {
    try {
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

//  END OF ROUTES
app.listen(port, () => {
  console.log(`RenewRoute server running on port ${port}`);
});
