import mongoose, { isValidObjectId } from "mongoose";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../middlewares/auth.middleware.js";
import { Tweet } from "../models/tweet.model.js";
import { User } from "../models/user.model.js";

const createTweet = asyncHandler(async (req, res) => {
    //TODO: create tweet

    const { content } = req.body;

    if (!content) throw new ApiError(200, "content is required");

    const tweet = await Tweet.create({
        content,
        owner: req.user._id,
    });

    if (!tweet)
        throw new ApiError(400, "Something went wrong while creating tweet");

    return res
        .status(201)
        .json(new ApiResponse(201, tweet, "Tweet created successfully"));
});

const getUserTweets = asyncHandler(async (req, res) => {
    // TODO: get user tweets
    const { userId } = req.params;
    if (!userId) throw new ApiError(400, "userId is required");
    if (!isValidObjectId(userId)) throw new ApiError(400, "Invalid userId");

    const user = await User.findById(userId);
    if (!user) throw new ApiError(404, "User not found");

    const tweets = await User.aggregate([
        {
            $match: {
                _id: new mongoose.Types.ObjectId(userId),
            },
        },
        {
            $lookup: {
                from: "tweets",
                localField: "_id",
                foreignField: "owner",
                as: "tweets",
                pipeline: [
                    {
                        $lookup: {
                            from: "users",
                            localField: "owner",
                            foreignField: "_id",
                            as: "tweetBy",
                            pipeline: [
                                {
                                    $project: {
                                        username: 1,
                                        _id: 0,
                                    },
                                },
                            ],
                        },
                    },
                    {
                        $unwind: "$tweetBy",
                    },
                    {
                        $project: {
                            tweetBy: 1,
                            _id: 0,
                        },
                    },
                ],
            },
        },
        {
            $unwind: "$tweets",
        },
        {
            $project: {
                username: 1,
                tweets: 1,
                _id: 0,
            },
        },
    ]);

    res.status(200).json(
        new ApiResponse(200, tweets, "Tweets fetched successfully")
    );
});

const updateTweet = asyncHandler(async (req, res) => {
    //TODO: update tweet

    const { tweetId } = req.params;
    const { content } = req.body;

    if (!tweetId) throw new ApiError(400, "Tweetid is required");
    if (!isValidObjectId(tweetId)) throw new ApiError(400, "Invalid tweetId");
    if (!content) throw new ApiError(400, "content is required");

    const tweet = await Tweet.findById(tweetId);
    if (!tweet) throw new ApiError(404, "Tweet not found");
    if (tweet.owner.toString() !== req.user._id)
        throw new ApiError(400, "Unauthorized to update the tweet");

    const updatedTweet = await Tweet.findByIdAndUpdate(
        tweet._id,
        {
            content,
        },
        { new: true }
    );

    if (!updatedTweet)
        throw new ApiError(
            400,
            "Something went wrong while updating the tweet"
        );

    return res
        .status(200)
        .json(new ApiResponse(200, updateTweet, "Tweet updated successfully"));
});

const deleteTweet = asyncHandler(async (req, res) => {
    const { tweetId } = req.params;

    if (!tweetId) throw new ApiError(400, "Tweetid is required");
    if (!isValidObjectId(tweetId)) throw new ApiError(400, "Invalid tweetId");

    const tweet = await Tweet.findById(tweetId);
    if (!tweet) throw new ApiError(404, "Tweet not found");
    if (tweet.owner.toString() !== req.user._id)
        throw new ApiError(400, "Unauthorized to delete the tweet");

    await Tweet.findByIdAndDelete(tweetId);

    res.status(204).end();
});

export { createTweet, updateTweet, getUserTweets, deleteTweet };
