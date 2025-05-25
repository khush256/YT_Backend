import mongoose, { isValidObjectId } from "mongoose";
import { Comment } from "../models/comment.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { Video } from "../models/video.model.js";

const getVideoComments = asyncHandler(async (req, res) => {
    const { videoId } = req.params;
    const { page = 1, limit = 10 } = req.query;

    if (!videoId) {
        throw new ApiError(400, "Video id is required");
    }
    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video id");
    }

    if (videoId.owner._id.toString() !== req.user._id.toString()) {
        if (videoId.isPublished === false) {
            throw new ApiError(403, "Video is not published yet");
        }
    }

    const customeLabels = {
        totalDocs: "totalComments",
        docs: "video",
        page: "currentPage",
    };

    const options = { page, limit, customeLabels };

    const pipeline = [
        {
            $match: {
                _id: new mongoose.Types.ObjectId(videoId),
            },
        },
        {
            $lookup: {
                from: "comments",
                localfield: "_id",
                foreignField: "video",
                as: "comments",
            },
        },
        {
            $project: {
                comments: 1,
                _id: 0,
                title: 1,
                owner: 1,
            },
        },
    ];

    const aggregation = Video.aggregate(pipeline);

    await Video.aggregatePaginate(aggregation, options)
        .then((data) => {
            return res
                .status(200)
                .json(
                    new ApiResponse(200, data, "comments fetched successfully")
                );
        })
        .catch((err) => {
            console.log(err);
            throw new ApiError(500, "Internal server error");
        });
});

const addComment = asyncHandler(async (req, res) => {
    const { videoId } = req.params;
    const { content } = req.body;

    if (!videoId) throw new ApiError(400, "Video id is required");
    if (!content) throw new ApiError(400, "Comment is required");
    if (!isValidObjectId(id)) throw new ApiError(400, "Invalid video id");

    const video = await Video.findById(videoId);
    if (!video) throw new ApiError(400, "Video not found");

    const comment = await Comment.create({
        video: videoId,
        content,
        owner: req.user._id,
    });

    return res
        .status(200)
        .json(200, comment, "Successfully commented on the video");
});

const updateComment = asyncHandler(async (req, res) => {
    const { content } = req.body;
    const { commentId } = req.params;

    if (!commentId) throw new ApiError(400, "Comment id is required");
    if (!content) throw new ApiError(400, "Content is required");
    if (!isValidObjectId(commentId))
        throw new ApiError(400, "Invalid commentId");

    const comment = await Comment.findById(commentId);
    if (!comment) throw new ApiError(404, "Comment not found");
    if (comment.owner.toString() !== req.user._id.toString())
        throw new ApiError(402, "Unauthorized to update comment");

    const updatedComment = await Comment.findByIdAndUpdate(
        comment._id,
        {
            content,
        },
        {
            new: true,
        }
    );

    return res
        .status(200)
        .json(
            new ApiResponse(200, updatedComment, "Comment updated successfully")
        );
});

const deleteComment = asyncHandler(async (req, res) => {
    const { commentId } = req.params;
    if (!commentId) throw new ApiError(400, "comment id id required");
    if (!isValidObjectId(commentId))
        throw new ApiError(400, "Invalid comment id");

    const comment = await Comment.findById(commentId);
    if (!comment) throw new ApiError(404, "Comment not found");
    if (comment.owner.toString() !== req.user._id.toString())
        throw new ApiError(403, "Unauthorized to delete comment");

    await Comment.findByIdAndDelete(comment._id);

    return res.status(204).end();
});

export { getVideoComments, addComment, updateComment, deleteComment };
