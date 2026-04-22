import { useEffect, useRef, useState } from "react";
import "./App.css";
import musicAPI from "./MusicData";

const DEFAULT_LYRICS = ["Lyrics đang được cập nhật."];

const hasTimestampLyrics = (lyricsLines) =>
  typeof lyricsLines[0] === "object" &&
  lyricsLines[0] !== null &&
  "time" in lyricsLines[0];

const autoTimeLyrics = (lyricsLines, lyricSync = {}, duration) => {
  if (!Array.isArray(lyricsLines) || lyricsLines.length === 0) {
    return DEFAULT_LYRICS;
  }

  if (hasTimestampLyrics(lyricsLines)) {
    return lyricsLines;
  }

  const start = Number(lyricSync.start ?? 0);
  const offset = Number(lyricSync.offset ?? 0);
  const configuredEnd = Number(lyricSync.end);
  const safeDuration = Number(duration);
  const fallbackEnd = Number.isFinite(safeDuration)
    ? safeDuration
    : start + lyricsLines.length * 3.2;
  const end = Number.isFinite(configuredEnd) ? configuredEnd : fallbackEnd;

  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return lyricsLines;
  }

  const weights = lyricsLines.map((line) =>
    Math.max(String(line).trim().length, 8),
  );
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  const timeSpan = end - start;
  let cursor = start + offset;

  return lyricsLines.map((text, index) => {
    const result = {
      time: Number(cursor.toFixed(2)),
      text,
    };

    if (index < lyricsLines.length - 1) {
      cursor += (timeSpan * weights[index]) / totalWeight;
    }

    return result;
  });
};

const getLyricsLines = (song, duration) => {
  if (!song || !Array.isArray(song.lyrics) || song.lyrics.length === 0) {
    return DEFAULT_LYRICS;
  }
  return autoTimeLyrics(song.lyrics, song.lyricSync, duration);
};

const getLyricText = (line) => {
  if (typeof line === "string") {
    return line;
  }
  if (line && typeof line === "object" && typeof line.text === "string") {
    return line.text;
  }
  return "";
};

const getActiveLyricIndex = (lyricsLines, currentTime, duration) => {
  if (!lyricsLines.length) {
    return 0;
  }

  const hasTimestamp =
    typeof lyricsLines[0] === "object" &&
    lyricsLines[0] !== null &&
    "time" in lyricsLines[0];

  if (hasTimestamp) {
    let activeIndex = 0;
    for (let i = 0; i < lyricsLines.length; i += 1) {
      if (currentTime >= Number(lyricsLines[i].time || 0)) {
        activeIndex = i;
      } else {
        break;
      }
    }
    return activeIndex;
  }

  if (!duration || Number.isNaN(duration)) {
    return 0;
  }

  const segmentDuration = duration / lyricsLines.length;
  return Math.min(
    lyricsLines.length - 1,
    Math.floor(currentTime / segmentDuration),
  );
};

const formatTime = (timeInSeconds) => {
  if (!Number.isFinite(timeInSeconds)) {
    return "00 : 00";
  }
  const minutes = Math.floor(timeInSeconds / 60);
  const seconds = Math.floor(timeInSeconds % 60);
  return `${minutes < 10 ? `0${minutes}` : minutes} : ${
    seconds < 10 ? `0${seconds}` : seconds
  }`;
};

const getRandomIndex = (length) => {
  if (!length) {
    return 0;
  }
  const buffer = new Uint32Array(1);
  crypto.getRandomValues(buffer);
  return buffer[0] % length;
};

const videoModules = import.meta.glob("../Assets/Videos/*", {
  eager: true,
  import: "default",
});

const resolveVideoPath = (videoFile) => {
  const key = `../Assets/Videos/${videoFile}`;
  return videoModules[key] || "";
};

function App() {
  const firstSong = musicAPI[0] || {};
  const [currentMusicDetails, setCurrentMusicDetails] = useState({
    songName: firstSong.songName || "NGÀY MAI NGƯỜI TA LẤY CHỒNG",
    songArtist: firstSong.songArtist || "VOI BẢN ĐÔN",
    songSrc: firstSong.songSrc || "",
    songAvatar: firstSong.songAvatar || "",
    lyrics: getLyricsLines(firstSong),
  });
  //UseStates Variables
  const [audioProgress, setAudioProgress] = useState(0);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [musicIndex, setMusicIndex] = useState(0);
  const [musicTotalLength, setMusicTotalLength] = useState("05 : 38");
  const [musicCurrentTime, setMusicCurrentTime] = useState("00 : 00");
  const [videoIndex, setVideoIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isPlaylistVisible, setIsPlaylistVisible] = useState(false);
  const [activeLyricIndex, setActiveLyricIndex] = useState(0);
  const [isShuffleOn, setIsShuffleOn] = useState(false);

  const togglePlaylist = () => {
    setIsPlaylistVisible(!isPlaylistVisible);
  };
  const handlePlaylistItemClick = (selectedSong) => {
    // Dừng âm thanh hiện tại nếu đang phát
    if (isAudioPlaying) {
      handleAudioPlay();
    }
    const index = musicAPI.findIndex((song) => song.id === selectedSong.id);
    if (index !== -1) {
      // Cập nhật trạng thái âm thanh và hiển thị chi tiết bài hát
      setMusicIndex(index);
      updateCurrentMusicDetails(index);
    }
    setIsPlaylistVisible(false);
  };

  const currentAudio = useRef();
  const lyricsContentRef = useRef(null);
  const lyricsLineRefs = useRef([]);

  useEffect(() => {
    if (lyricsContentRef.current) {
      lyricsContentRef.current.scrollTop = 0;
    }
  }, [currentMusicDetails.songName]);

  useEffect(() => {
    const activeLine = lyricsLineRefs.current[activeLyricIndex];
    if (activeLine) {
      activeLine.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [activeLyricIndex]);

  const handleMusicProgressBar = (e) => {
    setAudioProgress(e.target.value);
    currentAudio.current.currentTime =
      (e.target.value * currentAudio.current.duration) / 100;
  };

  //Change Avatar Class
  let avatarClass = ["objectFitCover", "objectFitContain", "none"];
  const [avatarClassIndex, setAvatarClassIndex] = useState(0);
  const handleAvatar = () => {
    if (avatarClassIndex >= avatarClass.length - 1) {
      setAvatarClassIndex(0);
    } else {
      setAvatarClassIndex(avatarClassIndex + 1);
    }
  };

  //Play Audio Function
  const handleAudioPlay = () => {
    if (currentAudio.current.paused) {
      currentAudio.current.play();
      setIsAudioPlaying(true);
    } else {
      currentAudio.current.pause();
      setIsAudioPlaying(false);
    }
  };

  const handleNextSong = () => {
    if (musicAPI.length === 0) {
      return;
    }

    if (isShuffleOn) {
      let nextIndex = getRandomIndex(musicAPI.length);
      if (musicAPI.length > 1) {
        while (nextIndex === musicIndex) {
          nextIndex = getRandomIndex(musicAPI.length);
        }
      }
      setMusicIndex(nextIndex);
      updateCurrentMusicDetails(nextIndex);
      return;
    }

    if (musicIndex >= musicAPI.length - 1) {
      let setNumber = 0;
      setMusicIndex(setNumber);
      updateCurrentMusicDetails(setNumber);
    } else {
      let setNumber = musicIndex + 1;
      setMusicIndex(setNumber);
      updateCurrentMusicDetails(setNumber);
    }
  };

  const handlePrevSong = () => {
    if (musicIndex === 0) {
      let setNumber = musicAPI.length - 1;
      setMusicIndex(setNumber);
      updateCurrentMusicDetails(setNumber);
    } else {
      let setNumber = musicIndex - 1;
      setMusicIndex(setNumber);
      updateCurrentMusicDetails(setNumber);
    }
  };

  const updateCurrentMusicDetails = (number) => {
    let musicObject = musicAPI[number];
    currentAudio.current.src = musicObject.songSrc;
    currentAudio.current.play();
    setCurrentMusicDetails({
      songName: musicObject.songName,
      songArtist: musicObject.songArtist,
      songSrc: musicObject.songSrc,
      songAvatar: musicObject.songAvatar,
      lyrics: getLyricsLines(musicObject, currentAudio.current.duration),
    });
    setActiveLyricIndex(0);
    setIsAudioPlaying(true);
  };

  const handleLoadedMetadata = () => {
    setMusicTotalLength(formatTime(currentAudio.current.duration));
    setMusicCurrentTime(formatTime(currentAudio.current.currentTime));
  };

  const handleAudioUpdate = () => {
    //Input total length of the audio
    if (Number.isFinite(currentAudio.current.duration)) {
      setMusicTotalLength(formatTime(currentAudio.current.duration));
    }

    //Input Music Current Time
    setMusicCurrentTime(formatTime(currentAudio.current.currentTime));

    const progress = parseInt(
      (currentAudio.current.currentTime / currentAudio.current.duration) * 100,
    );
    setAudioProgress(isNaN(progress) ? 0 : progress);

    const nextLyricIndex = getActiveLyricIndex(
      currentMusicDetails.lyrics,
      currentAudio.current.currentTime,
      currentAudio.current.duration,
    );
    setActiveLyricIndex((prevIndex) =>
      prevIndex === nextLyricIndex ? prevIndex : nextLyricIndex,
    );
  };

  const vidArray = [
    resolveVideoPath("video1.mp4"),
    resolveVideoPath("video2.mp4"),
    resolveVideoPath("video3.mp4"),
    resolveVideoPath("video4.mp4"),
    resolveVideoPath("video5.mp4"),
    resolveVideoPath("video6.mp4"),
  ];

  const handleChangeBackground = () => {
    if (videoIndex >= vidArray.length - 1) {
      setVideoIndex(0);
    } else {
      setVideoIndex(videoIndex + 1);
    }
  };
  const handleMute = () => {
    setIsMuted((prevIsMuted) => !prevIsMuted);
    if (isMuted) {
      currentAudio.current.muted = false;
    } else {
      currentAudio.current.muted = true;
    }
  };
  const handleReplay = () => {
    if (currentAudio.current) {
      currentAudio.current.currentTime = 0; // Đặt lại thời gian phát lại về 0
      currentAudio.current.play(); // Bắt đầu phát lại âm thanh
      setIsAudioPlaying(true); // Đặt trạng thái phát lại
      setActiveLyricIndex(0);
    }
  };
  return (
    <>
      <div className="container">
        <audio
          src={currentMusicDetails.songSrc}
          ref={currentAudio}
          onEnded={handleNextSong}
          onLoadedMetadata={handleLoadedMetadata}
          onTimeUpdate={handleAudioUpdate}
        ></audio>
        <video
          src={vidArray[videoIndex]}
          loop
          muted
          autoPlay
          className="backgroundVideo"
        ></video>
        <div className="blackScreen"></div>
        <div className="music-Container">
          <div className="musicInfo">
            <p className="musicPlayer">Music Player</p>
            <p className="music-Head-Name">{currentMusicDetails.songName}</p>
            <p className="music-Artist-Name">
              {currentMusicDetails.songArtist}
            </p>

            <img
              src={currentMusicDetails.songAvatar}
              className={avatarClass[avatarClassIndex]}
              onClick={handleAvatar}
              alt="song Avatar"
              id="songAvatar"
            />
          </div>
          <div className="lyricsPanel">
            <div className="lyricsHeader">
              <p className="lyricsTitle">Lyrics</p>
            </div>
            <div className="lyricsContent" ref={lyricsContentRef}>
              {currentMusicDetails.lyrics?.map((line, index) => (
                <p
                  key={`${currentMusicDetails.songName}-${index}`}
                  ref={(element) => {
                    lyricsLineRefs.current[index] = element;
                  }}
                  className={`lyricsLine ${activeLyricIndex === index ? "activeLyricLine" : ""}`}
                >
                  {getLyricText(line)}
                </p>
              ))}
            </div>
          </div>
          <div className="musicTimerDiv">
            <p className="musicCurrentTime">{musicCurrentTime}</p>
            <p className="musicTotalLenght">{musicTotalLength}</p>
          </div>
          <input
            type="range"
            name="musicProgressBar"
            className="musicProgressBar"
            value={audioProgress}
            onChange={handleMusicProgressBar}
          />
          <div className="musicControlers">
            <i
              className={`fa-solid fa-shuffle musicControler ${
                isShuffleOn ? "shuffleActive" : ""
              }`}
              onClick={() => setIsShuffleOn((prev) => !prev)}
            ></i>
            <i
              className="fa-solid fa-redo musicControler "
              onClick={handleReplay}
            ></i>
            <i
              className="fa-solid fa-backward musicControler"
              onClick={handlePrevSong}
            ></i>
            <i
              className={`fa-solid ${
                isAudioPlaying ? "fa-pause-circle" : "fa-circle-play"
              } playBtn`}
              onClick={handleAudioPlay}
            ></i>
            <i
              className="fa-solid fa-forward musicControler"
              onClick={handleNextSong}
            ></i>
            <i
              className={`fa-solid ${
                isMuted ? "fa-volume-mute" : "fa-volume-up"
              } volumeBtn`}
              onClick={handleMute}
            ></i>
          </div>
        </div>
        <div className="changeBackBtn" onClick={handleChangeBackground}>
          Change Background
        </div>
        {isPlaylistVisible && (
          <div className="playlist">
            <h1>Playlist</h1>
            <div className="song-list">
              {musicAPI.map((song) => (
                <div
                  key={song.id}
                  className="song-item"
                  onClick={() => handlePlaylistItemClick(song)}
                >
                  <img src={song.songAvatar} alt={`${song.songName} `} />
                  <div>
                    <p className="songName">{song.songName}</p>
                    <p className="songArtist">{song.songArtist}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="playlistBtn" onClick={togglePlaylist}>
          Playlist
        </div>
      </div>
    </>
  );
}

export default App;
