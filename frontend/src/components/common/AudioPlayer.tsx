import React, { useRef, useState } from 'react';
import { Slider, Tooltip } from 'antd';
import {
  PlayCircleOutlined,
  PauseCircleOutlined,
  SoundOutlined,
} from '@ant-design/icons';

interface AudioPlayerProps {
  src: string;
}

const AudioPlayer: React.FC<AudioPlayerProps> = ({ src }) => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (playing) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
    setPlaying(!playing);
  };

  const formatTime = (s: number) => {
    const min = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${min}:${sec.toString().padStart(2, '0')}`;
  };

  return (
    <div className="audio-player">
      <audio
        ref={audioRef}
        src={src}
        onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
        onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)}
        onEnded={() => setPlaying(false)}
      />
      <Tooltip title={playing ? '暂停' : '播放'}>
        <span className="audio-play-btn" onClick={togglePlay}>
          {playing ? (
            <PauseCircleOutlined style={{ fontSize: 32, color: '#1677ff' }} />
          ) : (
            <PlayCircleOutlined style={{ fontSize: 32, color: '#1677ff' }} />
          )}
        </span>
      </Tooltip>
      <div className="audio-progress">
        <Slider
          min={0}
          max={duration || 1}
          step={0.1}
          value={currentTime}
          onChange={(v) => {
            if (audioRef.current) audioRef.current.currentTime = v;
            setCurrentTime(v);
          }}
          tooltip={{ formatter: (v) => formatTime(v || 0) }}
        />
      </div>
      <span className="audio-time">
        {formatTime(currentTime)} / {formatTime(duration)}
      </span>
      <SoundOutlined style={{ marginLeft: 8, color: '#888' }} />
    </div>
  );
};

export default AudioPlayer;
