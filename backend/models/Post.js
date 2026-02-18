
const mongoose = require('mongoose');

const PostSchema = new mongoose.Schema({
    title: { type: String, required: true },
    description: { type: String },
    content: { type: String, required: true },
    author: { type: String, required: true },
    tags: [String],
    slug: { type: String, unique: true },
    image: {
      url: String,
      alt: String,
      caption: String,
      width: Number,
      height: Number
    },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Post', PostSchema);
