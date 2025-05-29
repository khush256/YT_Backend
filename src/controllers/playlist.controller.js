import mongoose, { isValidObjectId } from "mongoose";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { Playlist } from "../models/playlist.model.js";
import { User } from "../models/user.model.js";
import { Video } from "../models/video.model.js";

const createPlaylist = asyncHandler(async (req, res) => {
    const { name, description } = req.body;

    //TODO: create playlist
    if ([name, description].some((field) => field?.trim() === ""))
        throw new ApiError(404, "name and description both required ");

    const playlist = await Playlist.create({
        name,
        description,
        owner: req.user._id,
    });

    return res
        .status(201)
        .json(new ApiResponse(201, playlist, "Playlist created successfully"));
});

const getUserPlaylists = asyncHandler(async (req, res) => {
    const { userId } = req.params;
    //TODO: get user playlists
    if (!userId) throw new ApiError(400, "user id is required");
    if (!isValidObjectId(userId)) throw new ApiError(400, "Invalid user id");

    const user = await User.findById(userId);
    if (!user) throw new ApiError(404, "User not found");

    const playlists = await User.aggregate([
        {
            $match: {
                _id: new mongoose.Types.ObjectId(userId),
            },
        },
        {
            $lookup: {
                from: "playlists",
                localField: "_id",
                foreignField: "owner",
                as: "playlists",
            },
        },
        {
            $project: {
                playlists: 1,
            },
        },
    ]);

    return res
        .status(200)
        .json(
            new ApiResponse(200, playlists, "Successfully get user playlist")
        );
});

const getPlaylistById = asyncHandler(async (req, res) => {
    const { playlistId } = req.params;
    //TODO: get playlist by id

    if (!playlistId) throw new ApiError(400, "Playlist id is required");
    if (!isValidObjectId(playlistId))
        throw new ApiError(400, "Invalid playlist id");

    const playlist = await Playlist.findById(playlistId);
    if (!playlist) throw new ApiError(404, "Playlist not found");
    if (playlist.owner.toString() !== req.user._id.toString())
        throw new ApiError(403, "Unauthorized to access this playlist");

    return res
        .status(200)
        .json(new ApiResponse(200, playlist, "Successfully get playlist"));
});

const addVideoToPlaylist = asyncHandler(async (req, res) => {
    const { playlistId, videoId } = req.params;

    if ([playlistId, videoId].some((field) => field?.trim() === ""))
        throw new ApiError(400, "Both playlistId and videoId is required");

    if (!isValidObjectId(playlistId))
        throw new ApiError(400, "Invalid playlist id");
    if (!isValidObjectId(videoId)) throw new ApiError(400, "Invalid video id");

    const video = await Video.findById(videoId);
    if (!video) throw new ApiError(404, "Video not found");

    const playlist = await Playlist.findById(playlistId);
    if (!playlist) throw new ApiError(404, "Playlist not found");

    if (playlist.owner.toString() !== req.user._id.toString())
        throw new ApiError(403, "Unauthorized to access this playlist");

    if (playlist.videos.includes(video._id.toString())) {
        return res.status(200, playlist, "Video is already in playlist");
    } else {
        const updatedPlaylist = await Playlist.findByIdAndUpdate(
            playlist._id,
            {
                $push: { videos: new mongoose.Types.ObjectId(video._id) },
            },
            { new: true }
        );

        return res
            .status(200)
            .json(
                new ApiResponse(
                    200,
                    updatedPlaylist,
                    "Successfully added video to playlist"
                )
            );
    }
});

const removeVideoFromPlaylist = asyncHandler(async (req, res) => {
    const { playlistId, videoId } = req.params;
    // TODO: remove video from playlist

    if ([playlistId, videoId].some((field) => field?.trim() === ""))
        throw new ApiError(400, "Both playlistId and videoId is required");

    if (!isValidObjectId(playlistId))
        throw new ApiError(400, "Invalid playlist id");
    if (!isValidObjectId(videoId)) throw new ApiError(400, "Invalid video id");

    const video = await Video.findById(videoId);
    if (!video) throw new ApiError(404, "Video not found");

    const playlist = await Playlist.findById(playlistId);
    if (!playlist) throw new ApiError(404, "Playlist not found");

    if (playlist.owner.toString() !== req.user._id.toString())
        throw new ApiError(403, "Unauthorized to access this playlist");

    if (!playlist.videos.includes(video._id.toString))
        throw new ApiError(422, "Video not found in playlist");

    const updatedPlaylist = await Playlist.findByIdAndUpdate(
        playlist._id,
        {
            $pull: {
                videos: video._id,
            },
        },
        { new: true }
    );

    return res
        .status(200)
        .json(
            new ApiResponse(
                200,
                updatedPlaylist,
                "Successfully removed video from playlist"
            )
        );
});

const deletePlaylist = asyncHandler(async (req, res) => {
    const { playlistId } = req.params;
    // TODO: delete playlist

    if (!playlistId) throw new ApiError(400, "Playlist id is required");
    if (!isValidObjectId(playlistId))
        throw new ApiError(400, "Invalid playlist id");

    const playlist = await Playlist.findById(playlistId);
    if (!playlist) throw new ApiError(404, "Playlist not found");

    await Playlist.findByIdAndDelete(playlist._id);
    return res.status(204).end();
});

const updatePlaylist = asyncHandler(async (req, res) => {
    const { playlistId } = req.params;
    const { name, description } = req.body;
    //TODO: update playlist

    if (!playlistId) throw new ApiError(400, "PlaylistId is required");
    if (!isValidObjectId(playlistId))
        throw new ApiError(400, "Invalid playlistId");
    const playlist = await Playlist.findById(playlistId);
    if (!playlist) new ApiError(404, "Playlist not found");
    if (playlist.owner.toString() !== req.user._id.toString())
        next(new ApiError(403, "Unauthorized to access this playlist"));

    if (!name && !description) {
        throw new ApiError(400, "Must provide name or descriptions");
    }

    const updatedPlaylist = await Playlist.findByIdAndUpdate(
        playlist._id,
        {
            name,
            description,
        },
        { new: true }
    );
    return res.status(
        200,
        updatedPlaylist,
        "Successfully updated the playlist"
    );
});

export {
    createPlaylist,
    getUserPlaylists,
    getPlaylistById,
    addVideoToPlaylist,
    removeVideoFromPlaylist,
    deletePlaylist,
    updatePlaylist,
};
