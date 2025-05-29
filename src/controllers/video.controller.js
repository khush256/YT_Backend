import { asyncHandler } from "../utils/asyncHandler.js";
import { Video } from "../models/video.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import {
    deleteFromCloudinary,
    uploadOnCloudinary,
} from "../utils/cloudinary.js";
import mongoose, { isValidObjectId } from "mongoose";
import { User } from "../models/user.model.js";

const getAllVideos = asyncHandler(async (req, res) => {
    const { page = 1, limit = 10, query, sortBy, sortType, userId } = req.query;

    if (!userId || !isValidObjectId(userId)) {
        throw new ApiError(400, "Valid user ID is required");
    }

    const user = await User.aggregate([
        {
            $match: {
                _id: new mongoose.Types.ObjectId(userId),
            },
        },
        {
            $lookup: {
                from: "videos",
                localField: "_id",
                foreignField: "owner",
                as: "videos",
                pipeline: [
                    {
                        $project: {
                            owner: 0,
                        },
                    },
                ],
            },
        },
        {
            $project: {
                username: 1,
                email: 1,
                fullName: 1,
                videos: 1,
            },
        },
    ]);

    return res
        .status(200)
        .json(new ApiResponse(200, user, "Videos fetched successfully"));
});

const publishAVideo = asyncHandler(async (req, res) => {
    const { title, description } = req.body;

    // Check if files exist
    if (!req.files || !req.files.videoFile || !req.files.thumbnail) {
        throw new ApiError(400, "Both video file and thumbnail are required");
    }

    const videoLocalPath = await req.files?.videoFile[0]?.path;
    const thumbnailLocalPath = await req.files?.thumbnail[0]?.path;

    const data = { title, description, videoLocalPath, thumbnailLocalPath };
    for (let i = 0; i < data.length; i++) {
        if (!data[i]) {
            throw new ApiError(400, `${data[i]} is required`);
        }
    }

    const videoFile = await uploadOnCloudinary(videoLocalPath).catch((e) => {
        throw new ApiError(401, `Failed to upload video file ${e}`);
    });

    const thumbnail = await uploadOnCloudinary(thumbnailLocalPath).catch(
        (e) => {
            throw new ApiError(401, `Failed to upload thumbnail ${e}`);
        }
    );
    const duration = Math.floor(videoFile.duration);

    const video = await Video.create({
        videoFile: videoFile.url,
        thumbnail: thumbnail.url,
        title,
        description,
        duration,
        owner: req.user._id,
        isPublished: true,
    });

    return res
        .status(201)
        .json(new ApiResponse(201, video, "Video published successfully"));
});

const getVideoById = asyncHandler(async (req, res) => {
    const { videoId } = req.params;

    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video id");
    }

    let video = await Video.findById(videoId);
    if (!video) {
        throw new ApiError(400, "Video not found");
    }

    if (video.owner._id.toString() !== req.user._id.toString()) {
        console.log(video.owner._id, req.user._id);

        if (!video.isPublished) {
            throw new ApiError(403, "Video is not published");
        }

        video = await Video.findByIdAndUpdate(
            {
                _id: video._id,
            },
            {
                views: video.views + 1,
            },
            {
                new: true,
            }
        );
        console.log("video: ", video);

        await User.updateOne(
            {
                _id: req.user._id,
            },
            {
                $push: { watchHistory: new mongoose.Types.ObjectId(video._id) },
            }
        );
    }

    return res
        .status(200)
        .json(new ApiResponse(200, video, "Video fetched successfully"));
});

const updateVideo = asyncHandler(async (req, res) => {
    const { videoId } = req.params;
    const { description, title } = req.body;

    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "invalid video id");
    }

    const videoData = await Video.findById(videoId);
    if (!videoData) {
        throw new ApiError(400, "Video not found");
    }

    if (videoData.owner.toString() !== req.user._id.toString()) {
        throw new ApiError(402, "Unauthorized to update video");
    }

    let thumbnail;
    if (req.file && req.file?.path) {
        const thumbnailLocalPath = req.file.path;
        await deleteFromCloudinary(videoData.thumbnail).catch((e) => {
            console.log("Failed to delete the thumbnail ", e);
        });
        thumbnail = await uploadOnCloudinary(thumbnailLocalPath).catch((e) => {
            throw new ApiError(401, "Failed to upload thumbnail ", e);
        });
    }

    const updatedVideo = await Video.findByIdAndUpdate(
        {
            videoId,
        },
        {
            title,
            description,
            thumbnail: thumbnail.url,
        },
        {
            new: true,
        }
    );
    return res
        .status(200)
        .json(new ApiResponse(201, updatedVideo, "Video updated successfully"));
});

const deleteVideo = asyncHandler(async (req, res) => {
    const { videoId } = req.params;
    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video id");
    }

    const video = await Video.findById(videoId);

    if (!video) {
        throw new ApiError(400, "Video not found");
    }

    if (video.owner.toString() !== req.user._id.toString()) {
        throw new ApiError(402, "Unauthorized to delete video");
    }

    await deleteFromCloudinary(video.videoFile).catch((e) => {
        throw new ApiError(401, "Failed to delete video file ", e);
    });

    await deleteFromCloudinary(video.thumbnail).catch((e) => {
        throw new ApiError(401, "Failed to delete video thumbnail ", e);
    });

    await Video.findByIdAndDelete(videoId).catch((e) => {
        throw new ApiError(
            401,
            "Failed to delete video data from database ",
            e
        );
    });

    return res
        .status(204)
        .json(new ApiResponse(204, {}, "video deleted successfully"))
        .end();
});

const togglePublishStatus = asyncHandler(async (req, res) => {
    const { videoId } = req.params;

    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video Id");
    }

    const videoData = await Video.findById(videoId);
    if (!videoData) {
        throw new ApiError(404, "Video not found");
    }

    if (videoData.owner.toString() !== req.user._id.toString()) {
        throw new ApiError(402, "Unauthorized to delete video");
    }

    const video = await Video.findByIdAndUpdate(
        {
            videoId,
        },
        {
            isPublished: videoData.isPublished ? false : true,
        },
        {
            new: true,
        }
    );

    return res
        .status(200)
        .json(
            new ApiResponse(
                200,
                video,
                "Publish status toggled successfully    "
            )
        );
});

export {
    getAllVideos,
    publishAVideo,
    getVideoById,
    updateVideo,
    deleteVideo,
    togglePublishStatus,
};
