import express from "express";
import { upload } from "../config/cloudinary.js";

const router = express.Router();

// Upload single file
router.post("/single", upload.single("document"), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    const fileUrl = req.file.path; // Cloudinary URL
    res.json({
      message: "File uploaded successfully",
      fileUrl: fileUrl,
      filename: req.file.filename,
      originalName: req.file.originalname,
      size: req.file.bytes,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Upload multiple files
router.post("/multiple", upload.array("documents", 5), (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: "No files uploaded" });
    }

    const fileUrls = req.files.map((file) => ({
      fileUrl: `/uploads/${file.filename}`,
      filename: file.filename,
      originalName: file.originalname,
      size: file.size,
    }));

    res.json({
      message: "Files uploaded successfully",
      files: fileUrls,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Upload menu item image
router.post("/menu-image", upload.single("image"), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No image uploaded" });
    }

    // Cloudinary returns the URL in req.file.path
    const imageUrl = req.file.path;
    res.json({
      message: "Image uploaded successfully",
      imageUrl: imageUrl,
      filename: req.file.filename,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Delete file (Cloudinary)
router.delete("/:publicId", async (req, res) => {
  try {
    const publicId = req.params.publicId;
    // Note: Implement Cloudinary deletion if needed
    res.json({ message: "File deletion not implemented for cloud storage" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
