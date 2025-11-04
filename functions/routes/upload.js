const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const router = express.Router();

// Configure multer for file uploads
const storage = multer.memoryStorage(); // Use memory storage for Firebase Functions

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    // Allow images and PDFs
    const allowedTypes = /jpeg|jpg|png|gif|pdf/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error("Only images (JPEG, JPG, PNG, GIF) and PDF files are allowed"));
    }
  },
});

// Upload single file
router.post("/single", upload.single("document"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        message: "No file uploaded",
        code: "NO_FILE",
      });
    }

    // In Firebase Functions, you'd typically upload to Firebase Storage
    // For now, we'll return a mock response
    const filename = `document-${Date.now()}-${Math.random().toString(36).substring(7)}${path.extname(req.file.originalname)}`;
    
    // TODO: Implement Firebase Storage upload here
    // const bucket = admin.storage().bucket();
    // const file = bucket.file(`uploads/${filename}`);
    // await file.save(req.file.buffer);
    // const fileUrl = await file.getSignedUrl({ action: 'read', expires: '03-01-2500' });

    res.json({
      message: "File uploaded successfully",
      fileUrl: `/uploads/${filename}`,
      filename: filename,
      originalName: req.file.originalname,
      size: req.file.size,
    });
  } catch (error) {
    console.error("Upload error:", error);
    res.status(500).json({
      message: "Upload failed",
      code: "UPLOAD_ERROR",
    });
  }
});

// Upload multiple files
router.post("/multiple", upload.array("documents", 5), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        message: "No files uploaded",
        code: "NO_FILES",
      });
    }

    const uploadedFiles = [];

    for (const file of req.files) {
      const filename = `document-${Date.now()}-${Math.random().toString(36).substring(7)}${path.extname(file.originalname)}`;
      
      // TODO: Implement Firebase Storage upload here
      
      uploadedFiles.push({
        fileUrl: `/uploads/${filename}`,
        filename: filename,
        originalName: file.originalname,
        size: file.size,
      });
    }

    res.json({
      message: "Files uploaded successfully",
      files: uploadedFiles,
    });
  } catch (error) {
    console.error("Multiple upload error:", error);
    res.status(500).json({
      message: "Upload failed",
      code: "UPLOAD_ERROR",
    });
  }
});

// Upload menu item image
router.post("/menu-image", upload.single("image"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        message: "No image uploaded",
        code: "NO_IMAGE",
      });
    }

    // Validate that it's an image
    if (!req.file.mimetype.startsWith("image/")) {
      return res.status(400).json({
        message: "File must be an image",
        code: "INVALID_FILE_TYPE",
      });
    }

    const filename = `image-${Date.now()}-${Math.random().toString(36).substring(7)}${path.extname(req.file.originalname)}`;
    
    // TODO: Implement Firebase Storage upload here
    
    res.json({
      message: "Image uploaded successfully",
      imageUrl: `/uploads/${filename}`,
      filename: filename,
    });
  } catch (error) {
    console.error("Image upload error:", error);
    res.status(500).json({
      message: "Image upload failed",
      code: "IMAGE_UPLOAD_ERROR",
    });
  }
});

// Delete file
router.delete("/:filename", async (req, res) => {
  try {
    const { filename } = req.params;

    // TODO: Implement Firebase Storage deletion here
    // const bucket = admin.storage().bucket();
    // const file = bucket.file(`uploads/${filename}`);
    // await file.delete();

    res.json({
      message: "File deleted successfully",
      code: "FILE_DELETED",
    });
  } catch (error) {
    console.error("Delete file error:", error);
    res.status(500).json({
      message: "Failed to delete file",
      code: "DELETE_FILE_ERROR",
    });
  }
});

module.exports = router;