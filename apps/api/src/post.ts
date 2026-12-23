import mongoose from "mongoose";

import type {
  PostInput,
  PostPort,
  PostRecord
} from "./media.js";

const postSchema = new mongoose.Schema({
  authorUid: {
    type: String,
    required: true,
    trim: true
  },

  mediaUrl: {
    type: String,
    required: true,
    maxlength: 2048
  },

  caption: {
    type: String,
    trim: true,
    maxlength: 500,
    default: ""
  }
}, {
  timestamps: true,
  strict: "throw"
});

postSchema.index({
  createdAt: -1,
  _id: -1
});

postSchema.index({
  authorUid: 1,
  createdAt: -1
});

export const PostModel = mongoose.model(
  "Post",
  postSchema
);

function toRecord(post: {
  _id: mongoose.Types.ObjectId;
  authorUid: string;
  mediaUrl: string;
  caption: string;
  createdAt: Date;
  updatedAt: Date;
}): PostRecord {
  return {
    _id: post._id.toString(),
    authorUid: post.authorUid,
    mediaUrl: post.mediaUrl,
    caption: post.caption,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt
  };
}

export function createMongoPostStore(): PostPort {
  return {
    async create(input: PostInput) {
      const post = await PostModel.create(input);
      return toRecord(post);
    },

    async list() {
      const posts = await PostModel
        .find()
        .sort({
          createdAt: -1,
          _id: -1
        })
        .limit(100)
        .lean()
        .exec();

      return posts.map(toRecord);
    }
  };
}

