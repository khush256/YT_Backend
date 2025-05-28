import { Like } from "../models/like.model.js";
import { Video } from "../models/video.model.js";
import { User } from "../models/user.model.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { isValidObjectId } from "mongoose";
import { Comment } from "../models/comment.model.js";

const toggleVideoLike = asyncHandler(async (req, res) => {
    const { videoId } = req.params;
    //TODO: toggle like on video
    if (!isValidObjectId(video)) throw new ApiError(400, "Invalid object id");
    const video = await Video.findById(videoId);
    if (!video) throw new ApiError(404, "Video not found");
    if (video.owner._id.toString() !== req.user._id.toString()) {
        if (video.isPublished === false) {
            throw new ApiError(403, "Video is not published yet");
        }
    }

    const isLiked = await Like.find({
        video: videoId,
        likedBY: req.user._id,
    });

    if (isLiked.length > 0) {
        await Like.deleteOne({ video: video._id, likedBY: req.user._id });
        return res.status(204).send();
    } else {
        const like = await Like.create({
            video: video._id,
            likedBY: req.user._id,
        });
        return res.status(201).json(new ApiResponse(201, like, "Liked video"));
    }
});
const toggleCommentLike = asyncHandler(async (req, res) => {
    const { commentId } = req.params;

    if (!isValidObjectId(commentId))
        throw new ApiError(400, "Invalid object id");

    const comment = await Comment.findById(commentId);
    if (!comment) throw new ApiError(400, "Comment not found");

    const isLiked = await Like.find({
        comment: commentId,
        likedBy: req.user._id,
    });

    if (isLiked.length > 0) {
        await Like.deleteOne({
            comment: commentId,
            likedBY: req.user._id,
        });
        return res.status(204).send();
    } else {
        const like = await Like.create({
            comment: commentId,
            likedBY: req.user._id,
        });
        return res.status(201).json(new ApiError(201, like, "Liked comment"));
    }
});

const getLikedVideos = asyncHandler(async (req, res) => {
    // TODO: get all liked videos

    const { userId } = req.params;
    if (!isValidObjectId(userId)) throw new ApiError(400, "Invalid user id");

    const user = await User.findById(userId);
    if (!user) throw new ApiError(400, "User not found");

    const likedVideos = await User.aggregate([
        {
            $match: {
                _id: new mongoose.Types.ObjectId(userId),
            },
        },
        {
            $lookup: {
                from: "likes",
                localField: "_id",
                foreignField: "likedBy",
                as: "likedVideos",
                pipeline: [
                    {
                        $lookup: {
                            from: "videos",
                            localField: "video",
                            foreignField: "_id",
                            as: "video",
                            pipeline: [
                                {
                                    $match: {
                                        isPublished: true,
                                    },
                                },
                            ],
                        },
                    },
                    {
                        $unwind: "$video",
                    },
                    {
                        $replaceRoot: { newRoot: "$video" },
                    },
                ],
            },
        },
        {
            $project: {
                username: 1,
                likedVideos: 1,
            },
        },
    ]);

    return res
        .status(200)
        .json(
            new ApiResponse(200, likedVideos, "successfully got liked videos")
        );
});

export { toggleVideoLike, toggleCommentLike, getLikedVideos };
