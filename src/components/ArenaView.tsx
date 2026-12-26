import { useCallback, useEffect, useRef, useState } from 'react';
import Peer, { type DataConnection, type MediaConnection } from 'peerjs';
import {
  Camera,
  CameraOff,
  Check,
  Copy,
  Loader2,
  LogOut,
  Plus,
  RotateCcw,
  Shuffle,
  Swords,
  Users,
} from 'lucide-react';
import type { ArenaMatchRecord, ArenaMode } from '../types/training';
import {
  ARENA_MODES,
  ARENA_PEER_CONFIG,
  MATCHMAKING_SLOT_COUNT,
  PushupMotionDetector,
  buildMatchmakingOrder,
  evaluateArenaResult,
  formatArenaResultLabel,
  generateRoomCode,
  getArenaModeConfig,
  matchmakingSlotPeerId,
  normalizeRoomCode,
  roomCodeToPeerId,
} from '../utils/arena';
import { formatShortDateVi, formatTimerSeconds } from '../utils/training';

type CameraStatus = 'idle' | 'requesting' | 'ready' | 'denied' | 'unavailable';
type MatchRole = 'none' | 'solo' | 'host' | 'guest';
type MatchStage = 'lobby' | 'waiting' | 'countdown' | 'active' | 'finished';

type MatchSource = 'room' | 'random' | 'solo';

type ArenaPacket =
  | { type: 'hello'; name: string; mode?: ArenaMode }
  | { type: 'queue_matched'; name: string; mode: ArenaMode; roomCode: string }
  | { type: 'queue_busy' }
  | { type: 'ready'; ready: boolean; mode?: ArenaMode }
  | { type: 'start'; mode: ArenaMode }
  | { type: 'rep'; count: number }
  | { type: 'finish'; finalReps: number }
  | { type: 'rematch' };

interface ArenaViewProps {
  playerName: string;
  initialRoomCode?: string;
  arenaHistory: ArenaMatchRecord[];
  onChangePlayerName: (name: string) => void;
  onRecordMatch: (match: Omit<ArenaMatchRecord, 'id' | 'dateIso'>) => void;
}

export function ArenaView({
  playerName,
  initialRoomCode = '',
  arenaHistory,
  onChangePlayerName,
  onRecordMatch,
}: ArenaViewProps) {
  const [mode, setMode] = useState<ArenaMode>('60s');
  const [joinInput, setJoinInput] = useState(initialRoomCode);
  const [roomCode, setRoomCode] = useState('');
  const [role, setRole] = useState<MatchRole>('none');
  const [stage, setStage] = useState<MatchStage>('lobby');

  // Camera state
  const [camStatus, setCamStatus] = useState<CameraStatus>('idle');
  const [camError, setCamError] = useState('');
  const [autoDetect, setAutoDetect] = useState(true);
  const [depthPercent, setDepthPercent] = useState(0);
  const [motionPhase, setMotionPhase] = useState<'ready' | 'down' | 'up'>('ready');

  // Peer / Opponent state
  const [connectionStatus, setConnectionStatus] = useState('');
  const [connectionError, setConnectionError] = useState('');
  const [opponentName, setOpponentName] = useState('Đối thủ');
  const [opponentConnected, setOpponentConnected] = useState(false);
  const [opponentReady, setOpponentReady] = useState(false);
  const [myReady, setMyReady] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isMatchmaking, setIsMatchmaking] = useState(false);
  const [queueElapsedSec, setQueueElapsedSec] = useState(0);
  const [matchSource, setMatchSource] = useState<MatchSource>('room');

  // Match counters
  const [countdown, setCountdown] = useState(3);
  const [timeLeft, setTimeLeft] = useState(getArenaModeConfig('60s').targetSeconds);
  const [myReps, setMyReps] = useState(0);
  const [opponentReps, setOpponentReps] = useState(0);
  const [lastResult, setLastResult] = useState<'win' | 'loss' | 'draw' | 'solo' | null>(null);

  // Refs for hardware & networking lifecycle
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const peerRef = useRef<Peer | null>(null);
  const dataConnRef = useRef<DataConnection | null>(null);
  const mediaCallRef = useRef<MediaConnection | null>(null);
  const detectorRef = useRef(new PushupMotionDetector());
  const sampleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const myRepsRef = useRef(0);
  const opponentRepsRef = useRef(0);
  const stageRef = useRef<MatchStage>('lobby');
  const roleRef = useRef<MatchRole>('none');
  const modeRef = useRef<ArenaMode>('60s');
  const opponentNameRef = useRef('Đối thủ');
  const opponentConnectedRef = useRef(false);
  const opponentReadyRef = useRef(false);
  const myReadyRef = useRef(false);
  const matchSourceRef = useRef<MatchSource>('room');
  const matchmakingCancelRef = useRef(false);
  const probePeerRef = useRef<Peer | null>(null);
  const matchSavedRef = useRef(false);

  useEffect(() => {
    myRepsRef.current = myReps;
  }, [myReps]);
  useEffect(() => {
    opponentRepsRef.current = opponentReps;
  }, [opponentReps]);
  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);
  useEffect(() => {
    roleRef.current = role;
  }, [role]);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);
  useEffect(() => {
    opponentNameRef.current = opponentName;
  }, [opponentName]);
  useEffect(() => {
    opponentConnectedRef.current = opponentConnected;
  }, [opponentConnected]);
  useEffect(() => {
    opponentReadyRef.current = opponentReady;
  }, [opponentReady]);
  useEffect(() => {
    myReadyRef.current = myReady;
  }, [myReady]);
  useEffect(() => {
    matchSourceRef.current = matchSource;
  }, [matchSource]);

  useEffect(() => {
    if (!isMatchmaking) {
      setQueueElapsedSec(0);
      return;
    }
    const startedAt = Date.now();
    const id = window.setInterval(() => {
      setQueueElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, [isMatchmaking]);

  const attachStreams = useCallback(() => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
    if (remoteVideoRef.current && remoteStreamRef.current) {
      remoteVideoRef.current.srcObject = remoteStreamRef.current;
    }
  }, []);

  useEffect(() => {
    attachStreams();
  }, [stage, camStatus, opponentConnected, attachStreams]);

  const stopCamera = useCallback(() => {
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        track.stop();
      }
      localStreamRef.current = null;
    }
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
    setCamStatus('idle');
    setDepthPercent(0);
    setMotionPhase('ready');
    detectorRef.current.reset();
  }, []);

  const requestCamera = useCallback(async () => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCamStatus('unavailable');
      setCamError(
        'Trình duyệt hoặc thiết bị hiện tại không hỗ trợ truy cập camera. Bạn vẫn có thể dùng nút +1 Rep (phím Space).'
      );
      return null;
    }

    setCamStatus('requesting');
    setCamError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      setCamStatus('ready');

      // If already connected to a remote peer as host/guest, send video immediately
      if (peerRef.current && dataConnRef.current?.open && roleRef.current === 'guest' && roomCode) {
        const call = peerRef.current.call(roomCodeToPeerId(roomCode), stream);
        mediaCallRef.current = call;
        call.on('stream', (remoteStream) => {
          remoteStreamRef.current = remoteStream;
          if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStream;
        });
      }
      return stream;
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCamStatus('denied');
        setCamError(
          'Bạn đã từ chối quyền camera. Hãy nhấn biểu tượng ổ khóa trên thanh địa chỉ trình duyệt để cho phép camera, hoặc dùng nút +1 Rep.'
        );
      } else {
        setCamStatus('unavailable');
        setCamError(
          'Không tìm thấy camera hoặc camera đang được ứng dụng khác sử dụng. Bạn vẫn có thể đếm bằng phím Space.'
        );
      }
      return null;
    }
  }, [roomCode]);

  const destroyPeer = useCallback(() => {
    matchmakingCancelRef.current = true;
    try {
      probePeerRef.current?.destroy();
    } catch {
      // ignore
    }
    probePeerRef.current = null;

    try {
      mediaCallRef.current?.close();
    } catch {
      // ignore
    }
    mediaCallRef.current = null;

    try {
      dataConnRef.current?.close();
    } catch {
      // ignore
    }
    dataConnRef.current = null;

    try {
      peerRef.current?.destroy();
    } catch {
      // ignore
    }
    peerRef.current = null;

    remoteStreamRef.current = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    setOpponentConnected(false);
    setOpponentReady(false);
    setMyReady(false);
    setIsMatchmaking(false);
  }, []);

  // Full cleanup on unmount
  useEffect(() => {
    return () => {
      destroyPeer();
      stopCamera();
    };
  }, [destroyPeer, stopCamera]);

  const sendPacket = useCallback((packet: ArenaPacket) => {
    if (dataConnRef.current && dataConnRef.current.open) {
      dataConnRef.current.send(packet);
    }
  }, []);

  const beginCountdown = useCallback((matchMode: ArenaMode) => {
    matchSavedRef.current = false;
    detectorRef.current.reset();
    setMode(matchMode);
    setMyReps(0);
    setOpponentReps(0);
    setLastResult(null);
    setTimeLeft(getArenaModeConfig(matchMode).targetSeconds);
    setCountdown(3);
    setStage('countdown');
  }, []);

  const finishMatch = useCallback(
    (finalMy: number, finalOpp: number) => {
      if (stageRef.current === 'finished') return;
      setStage('finished');
      const isSolo = roleRef.current === 'solo';
      const result = evaluateArenaResult(finalMy, finalOpp, isSolo);
      setLastResult(result);

      if (!matchSavedRef.current) {
        matchSavedRef.current = true;
        onRecordMatch({
          mode: modeRef.current,
          myReps: finalMy,
          opponentReps: isSolo ? 0 : finalOpp,
          opponentName: isSolo ? 'Tự tập' : opponentNameRef.current,
          result,
        });
      }
    },
    [onRecordMatch]
  );

  const registerRep = useCallback(() => {
    if (stageRef.current !== 'active') return;
    setMyReps((prev) => {
      const next = prev + 1;
      sendPacket({ type: 'rep', count: next });
      const target = getArenaModeConfig(modeRef.current).targetReps;
      if (target && next >= target) {
        sendPacket({ type: 'finish', finalReps: next });
        window.setTimeout(() => finishMatch(next, opponentRepsRef.current), 0);
      }
      return next;
    });
  }, [sendPacket, finishMatch]);

  // Countdown tick
  useEffect(() => {
    if (stage !== 'countdown') return;
    const id = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          setStage('active');
          detectorRef.current.reset();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [stage]);

  // Active match timer
  useEffect(() => {
    if (stage !== 'active') return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          sendPacket({ type: 'finish', finalReps: myRepsRef.current });
          finishMatch(myRepsRef.current, opponentRepsRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [stage, sendPacket, finishMatch]);

  // Spacebar manual rep shortcut during active match
  useEffect(() => {
    if (stage !== 'active') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        registerRep();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stage, registerRep]);

  // Lightweight local camera optical vertical-motion rep detector (~12 Hz)
  useEffect(() => {
    if (!autoDetect || camStatus !== 'ready' || (stage !== 'active' && stage !== 'countdown')) {
      return;
    }
    if (!sampleCanvasRef.current) {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 48;
      sampleCanvasRef.current = c;
    }

    const canvas = sampleCanvasRef.current;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const interval = window.setInterval(() => {
      const video = localVideoRef.current;
      if (!video || video.readyState < 2) return;

      ctx.drawImage(video, 0, 0, 64, 48);
      const frame = ctx.getImageData(0, 0, 64, 48).data;

      // Measure vertical weighted center of darker/foreground mass inside middle frame crop
      let weightSum = 0;
      let yWeightedSum = 0;
      for (let y = 4; y < 44; y++) {
        for (let x = 10; x < 54; x += 2) {
          const idx = (y * 64 + x) * 4;
          const lum = (frame[idx] * 0.299 + frame[idx + 1] * 0.587 + frame[idx + 2] * 0.114) / 255;
          // Higher weight for darker pixels (typical upper-body silhouette against brighter background)
          const w = 1 - lum;
          weightSum += w;
          yWeightedSum += w * (y / 48);
        }
      }

      if (weightSum <= 0.1) return;
      const centroidY = yWeightedSum / weightSum;
      const out = detectorRef.current.pushSample(centroidY, performance.now());
      setDepthPercent(out.depthPercent);
      setMotionPhase(out.phase);
      if (out.countedRep && stageRef.current === 'active') {
        registerRep();
      }
    }, 85);

    return () => window.clearInterval(interval);
  }, [autoDetect, camStatus, stage, registerRep]);

  const wireDataConnection = useCallback(
    (conn: DataConnection, isHost: boolean, alreadyOpen = false) => {
      dataConnRef.current = conn;

      if (!alreadyOpen) {
        conn.on('open', () => {
          setOpponentConnected(true);
          setConnectionError('');
          setConnectionStatus('Đã kết nối với đối thủ.');
          const myName = playerName.trim() || (isHost ? 'Chủ phòng' : 'Khách');
          conn.send({ type: 'hello', name: myName, mode: isHost ? modeRef.current : undefined });
        });
      }

      conn.on('data', (raw) => {
        const packet = raw as ArenaPacket;
        if (!packet || typeof packet !== 'object' || !('type' in packet)) return;

        if (packet.type === 'hello') {
          setOpponentName(packet.name || 'Đối thủ');
          if (packet.mode) setMode(packet.mode);
        } else if (packet.type === 'queue_matched') {
          setOpponentName(packet.name || 'Đối thủ');
          setMode(packet.mode);
          setRoomCode(packet.roomCode);
          setIsMatchmaking(false);
          setOpponentConnected(true);
          setConnectionStatus(`Đã ghép ngẫu nhiên với ${packet.name || 'Đối thủ'}.`);
        } else if (packet.type === 'ready') {
          setOpponentReady(packet.ready);
          if (packet.mode) setMode(packet.mode);
          if (
            isHost &&
            packet.ready &&
            myReadyRef.current &&
            matchSourceRef.current === 'random' &&
            stageRef.current === 'waiting'
          ) {
            const matchMode = modeRef.current;
            sendPacket({ type: 'start', mode: matchMode });
            beginCountdown(matchMode);
          }
        } else if (packet.type === 'start') {
          beginCountdown(packet.mode);
        } else if (packet.type === 'rep') {
          setOpponentReps(packet.count);
        } else if (packet.type === 'finish') {
          setOpponentReps(packet.finalReps);
          const target = getArenaModeConfig(modeRef.current).targetReps;
          if (target && packet.finalReps >= target) {
            finishMatch(myRepsRef.current, packet.finalReps);
          }
        } else if (packet.type === 'rematch') {
          setStage('waiting');
          setMyReady(false);
          setOpponentReady(false);
          setLastResult(null);
          setMyReps(0);
          setOpponentReps(0);
        }
      });

      conn.on('close', () => {
        setOpponentConnected(false);
        setOpponentReady(false);
        setConnectionStatus('Đối thủ đã rời phòng.');
      });

      conn.on('error', () => {
        setConnectionError('Kết nối dữ liệu bị gián đoạn. Hãy thử tạo phòng mới.');
      });
    },
    [playerName, beginCountdown, finishMatch, sendPacket]
  );

  const probeQueueSlotAsGuest = useCallback(
    (
      slotPeerId: string,
      myName: string
    ): Promise<
      | { status: 'matched'; peer: Peer; conn: DataConnection; name: string; mode: ArenaMode; roomCode: string }
      | { status: 'busy' }
      | { status: 'network_error' }
    > => {
      return new Promise((resolve) => {
        let settled = false;
        const guestPeer = new Peer(ARENA_PEER_CONFIG);
        probePeerRef.current = guestPeer;

        const finish = (
          result:
            | { status: 'matched'; peer: Peer; conn: DataConnection; name: string; mode: ArenaMode; roomCode: string }
            | { status: 'busy' }
            | { status: 'network_error' }
        ) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timeoutId);
          if (probePeerRef.current === guestPeer) probePeerRef.current = null;
          if (result.status !== 'matched') {
            try {
              guestPeer.destroy();
            } catch {
              // ignore
            }
          }
          resolve(result);
        };

        let timeoutId = window.setTimeout(() => {
          finish({ status: 'busy' });
        }, 7000);

        guestPeer.on('open', () => {
          if (matchmakingCancelRef.current) {
            finish({ status: 'busy' });
            return;
          }
          const conn = guestPeer.connect(slotPeerId, { reliable: true });
          conn.on('open', () => {
            window.clearTimeout(timeoutId);
            timeoutId = window.setTimeout(() => {
              finish({ status: 'busy' });
            }, 3500);
            conn.send({ type: 'hello', name: myName });
          });
          conn.on('data', (raw) => {
            const packet = raw as ArenaPacket;
            if (!packet || typeof packet !== 'object' || !('type' in packet)) return;
            if (packet.type === 'queue_busy') {
              finish({ status: 'busy' });
            } else if (packet.type === 'queue_matched') {
              finish({
                status: 'matched',
                peer: guestPeer,
                conn,
                name: packet.name || 'Đối thủ',
                mode: packet.mode,
                roomCode: packet.roomCode,
              });
            }
          });
          conn.on('error', () => finish({ status: 'busy' }));
          conn.on('close', () => {
            if (!settled) finish({ status: 'busy' });
          });
        });

        guestPeer.on('error', (err) => {
          if (err.type === 'peer-unavailable') {
            finish({ status: 'busy' });
          } else {
            finish({ status: 'network_error' });
          }
        });
      });
    },
    []
  );

  const tryClaimQueueSlot = useCallback(
    (
      slotPeerId: string
    ): Promise<
      | { status: 'claimed'; peer: Peer }
      | { status: 'taken' }
      | { status: 'network_error' }
    > => {
      return new Promise((resolve) => {
        let settled = false;
        const hostPeer = new Peer(slotPeerId, ARENA_PEER_CONFIG);
        probePeerRef.current = hostPeer;

        const finish = (
          res:
            | { status: 'claimed'; peer: Peer }
            | { status: 'taken' }
            | { status: 'network_error' }
        ) => {
          if (settled) return;
          settled = true;
          if (probePeerRef.current === hostPeer) probePeerRef.current = null;
          if (res.status !== 'claimed') {
            try {
              hostPeer.destroy();
            } catch {
              // ignore
            }
          }
          resolve(res);
        };

        hostPeer.on('open', () => finish({ status: 'claimed', peer: hostPeer }));
        hostPeer.on('error', (err) => {
          if (err.type === 'unavailable-id') {
            finish({ status: 'taken' });
          } else {
            finish({ status: 'network_error' });
          }
        });
      });
    },
    []
  );

  const handleFindRandomMatch = async () => {
    setConnectionError('');
    destroyPeer();
    matchmakingCancelRef.current = false;

    const stream = camStatus === 'idle' ? await requestCamera() : localStreamRef.current;
    if (matchmakingCancelRef.current) return;

    const selectedMode = modeRef.current;
    const myName = playerName.trim() || 'Người chơi';
    setMatchSource('random');
    setRole('host');
    setRoomCode('');
    setOpponentName('Đối thủ');
    setStage('waiting');
    setIsMatchmaking(true);
    setConnectionStatus(`Đang tìm đối thủ thật ở chế độ ${getArenaModeConfig(selectedMode).label}...`);

    const slots = buildMatchmakingOrder(MATCHMAKING_SLOT_COUNT);
    for (const slot of slots) {
      if (matchmakingCancelRef.current) return;
      const slotPeerId = matchmakingSlotPeerId(selectedMode, slot);
      const claim = await tryClaimQueueSlot(slotPeerId);
      if (matchmakingCancelRef.current) {
        if (claim.status === 'claimed') {
          try {
            claim.peer.destroy();
          } catch {
            // ignore
          }
        }
        return;
      }

      if (claim.status === 'network_error') {
        setIsMatchmaking(false);
        setStage('lobby');
        setRole('none');
        setConnectionError(
          'Không thể kết nối máy chủ ghép trận WebRTC. Hãy kiểm tra mạng và thử lại hoặc dùng Mã phòng.'
        );
        return;
      }

      if (claim.status === 'claimed') {
        const hostPeer = claim.peer;
        peerRef.current = hostPeer;
        setRole('host');
        setConnectionStatus(
          `Đang chờ người chơi khác cùng ghép trận (${getArenaModeConfig(selectedMode).label})...`
        );

        hostPeer.on('connection', (conn) => {
          conn.on('open', () => {
            if (opponentConnectedRef.current || matchmakingCancelRef.current) {
              conn.send({ type: 'queue_busy' } satisfies ArenaPacket);
              window.setTimeout(() => {
                try {
                  conn.close();
                } catch {
                  // ignore
                }
              }, 120);
              return;
            }

            opponentConnectedRef.current = true;
            const displayCode = generateRoomCode();
            setRoomCode(displayCode);
            setIsMatchmaking(false);
            setOpponentConnected(true);
            setConnectionStatus('Đã ghép trận ngẫu nhiên! Cả hai nhấn Sẵn sàng để bắt đầu.');
            wireDataConnection(conn, true, true);
            conn.send({
              type: 'queue_matched',
              name: myName,
              mode: modeRef.current,
              roomCode: displayCode,
            } satisfies ArenaPacket);
          });
        });

        hostPeer.on('call', (call) => {
          if (mediaCallRef.current) {
            try {
              call.close();
            } catch {
              // ignore
            }
            return;
          }
          mediaCallRef.current = call;
          call.answer(localStreamRef.current ?? undefined);
          call.on('stream', (remoteStream) => {
            remoteStreamRef.current = remoteStream;
            if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStream;
          });
        });

        hostPeer.on('error', () => {
          if (!opponentConnectedRef.current && !matchmakingCancelRef.current) {
            setConnectionError('Kết nối hàng đợi bị gián đoạn. Vui lòng thử ghép lại.');
          }
        });
        return;
      }

      // Slot is already held by another player -> attempt direct handshake
      const probe = await probeQueueSlotAsGuest(slotPeerId, myName);
      if (matchmakingCancelRef.current) {
        if (probe.status === 'matched') {
          try {
            probe.peer.destroy();
          } catch {
            // ignore
          }
        }
        return;
      }

      if (probe.status === 'network_error') {
        setIsMatchmaking(false);
        setStage('lobby');
        setRole('none');
        setConnectionError('Không thể kết nối máy chủ ghép trận WebRTC. Hãy thử lại.');
        return;
      }

      if (probe.status === 'matched') {
        peerRef.current = probe.peer;
        setRole('guest');
        setMode(probe.mode);
        setRoomCode(probe.roomCode);
        setOpponentName(probe.name);
        setIsMatchmaking(false);
        setOpponentConnected(true);
        setConnectionStatus(`Đã ghép trận ngẫu nhiên với ${probe.name}!`);
        wireDataConnection(probe.conn, false, true);

        probe.conn.send({ type: 'hello', name: myName });

        if (stream) {
          const call = probe.peer.call(slotPeerId, stream);
          mediaCallRef.current = call;
          call.on('stream', (remoteStream) => {
            remoteStreamRef.current = remoteStream;
            if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStream;
          });
        }

        probe.peer.on('call', (call) => {
          mediaCallRef.current = call;
          call.answer(localStreamRef.current ?? undefined);
          call.on('stream', (remoteStream) => {
            remoteStreamRef.current = remoteStream;
            if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStream;
          });
        });
        return;
      }
    }

    setIsMatchmaking(false);
    setStage('lobby');
    setRole('none');
    setConnectionError(
      'Cả 12 phòng ghép trận ngẫu nhiên hiện đều đang thi đấu. Vui lòng thử lại sau hoặc tạo phòng riêng.'
    );
  };

  const handleCreateRoom = async () => {
    setConnectionError('');
    destroyPeer();

    if (camStatus === 'idle') {
      await requestCamera();
    }

    const code = generateRoomCode();
    setMatchSource('room');
    setRoomCode(code);
    setRole('host');
    setStage('waiting');
    setConnectionStatus('Đang tạo phòng solo...');

    const peer = new Peer(roomCodeToPeerId(code), ARENA_PEER_CONFIG);
    peerRef.current = peer;

    peer.on('open', () => {
      setConnectionStatus(`Đang chờ đối thủ nhập mã ${code}...`);
    });

    peer.on('connection', (conn) => {
      wireDataConnection(conn, true);
    });

    peer.on('call', (call) => {
      mediaCallRef.current = call;
      call.answer(localStreamRef.current ?? undefined);
      call.on('stream', (remoteStream) => {
        remoteStreamRef.current = remoteStream;
        if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStream;
      });
    });

    peer.on('error', (err) => {
      setConnectionError(
        err.type === 'unavailable-id'
          ? 'Mã phòng vừa trùng, vui lòng nhấn Tạo phòng lần nữa.'
          : 'Không thể kết nối máy chủ trung gian WebRTC. Hãy kiểm tra mạng và thử lại.'
      );
    });
  };

  const handleJoinRoom = async () => {
    const code = normalizeRoomCode(joinInput);
    if (!code) {
      setConnectionError('Vui lòng nhập mã phòng (ví dụ: CALI-4829).');
      return;
    }

    setConnectionError('');
    destroyPeer();

    const stream = camStatus === 'idle' ? await requestCamera() : localStreamRef.current;

    setMatchSource('room');
    setRoomCode(code);
    setRole('guest');
    setStage('waiting');
    setConnectionStatus(`Đang kết nối vào phòng ${code}...`);

    const peer = new Peer(ARENA_PEER_CONFIG);
    peerRef.current = peer;

    peer.on('open', () => {
      const targetId = roomCodeToPeerId(code);
      const conn = peer.connect(targetId, { reliable: true });
      wireDataConnection(conn, false);

      if (stream) {
        const call = peer.call(targetId, stream);
        mediaCallRef.current = call;
        call.on('stream', (remoteStream) => {
          remoteStreamRef.current = remoteStream;
          if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStream;
        });
      }
    });

    peer.on('call', (call) => {
      mediaCallRef.current = call;
      call.answer(localStreamRef.current ?? undefined);
      call.on('stream', (remoteStream) => {
        remoteStreamRef.current = remoteStream;
        if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStream;
      });
    });

    peer.on('error', (err) => {
      if (err.type === 'peer-unavailable') {
        setConnectionError(`Không tìm thấy phòng ${code}. Kiểm tra lại mã phòng từ đối thủ.`);
      } else {
        setConnectionError('Không thể kết nối WebRTC. Hãy thử lại.');
      }
    });
  };

  const handleStartSoloPractice = async () => {
    setConnectionError('');
    destroyPeer();
    if (camStatus === 'idle') {
      await requestCamera();
    }
    setMatchSource('solo');
    setRole('solo');
    setRoomCode('');
    beginCountdown(mode);
  };

  const handleToggleReady = () => {
    const next = !myReady;
    setMyReady(next);
    sendPacket({ type: 'ready', ready: next, mode: role === 'host' ? mode : undefined });
    if (
      role === 'host' &&
      next &&
      opponentReadyRef.current &&
      matchSourceRef.current === 'random' &&
      stageRef.current === 'waiting'
    ) {
      sendPacket({ type: 'start', mode });
      beginCountdown(mode);
    }
  };

  const handleHostStartMatch = () => {
    sendPacket({ type: 'start', mode });
    beginCountdown(mode);
  };

  const handleRematch = () => {
    if (role === 'solo') {
      beginCountdown(mode);
      return;
    }
    sendPacket({ type: 'rematch' });
    setStage('waiting');
    setMyReady(false);
    setOpponentReady(false);
    setLastResult(null);
    setMyReps(0);
    setOpponentReps(0);
  };

  const handleLeaveArena = () => {
    destroyPeer();
    setMatchSource('room');
    setRole('none');
    setRoomCode('');
    setStage('lobby');
    setMyReps(0);
    setOpponentReps(0);
    setLastResult(null);
    setConnectionStatus('');
    setConnectionError('');
  };

  const handleCopyInvite = async () => {
    if (!roomCode) return;
    const url = `${window.location.origin}${window.location.pathname}?arena=${encodeURIComponent(
      roomCode
    )}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setCopiedLink(false);
    }
  };

  const modeConfig = getArenaModeConfig(mode);
  const myPct = modeConfig.targetReps
    ? Math.min(100, Math.round((myReps / modeConfig.targetReps) * 100))
    : 0;
  const oppPct = modeConfig.targetReps
    ? Math.min(100, Math.round((opponentReps / modeConfig.targetReps) * 100))
    : 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#1E563B]">
            Kết nối video P2P trực tiếp · Tự đếm bằng camera + phím Space
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#171C19] tracking-tight">
            Push-Up Arena 1v1
          </h1>
          <p className="text-sm text-[#525D56] max-w-2xl">
            Cấp quyền camera để thấy nhau qua video trực tiếp và solo chống đẩy theo thời gian
            thực với bạn bè bằng mã phòng riêng.
          </p>
        </div>

        {stage !== 'lobby' && (
          <button
            type="button"
            onClick={handleLeaveArena}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-[#525D56] hover:text-[#171C19] bg-white border border-[#DFE4DF] rounded-lg transition-colors self-start md:self-auto cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            Rời phòng
          </button>
        )}
      </div>

      {/* LOBBY VIEW */}
      {stage === 'lobby' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Camera Preview & Permission Card */}
          <div className="lg:col-span-6 space-y-4">
            <div className="bg-white border border-[#DFE4DF] rounded-xl overflow-hidden">
              <div className="relative aspect-[4/3] bg-[#EAEFEA] flex items-center justify-center overflow-hidden">
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover scale-x-[-1] ${
                    camStatus === 'ready' ? 'block' : 'hidden'
                  }`}
                />
                {camStatus !== 'ready' && (
                  <div className="p-6 text-center space-y-3 max-w-sm">
                    <Camera className="w-9 h-9 mx-auto text-[#6D7871]" strokeWidth={1.5} />
                    <p className="text-sm font-semibold text-[#171C19]">
                      {camStatus === 'requesting'
                        ? 'Đang chờ bạn cấp quyền camera...'
                        : camStatus === 'denied'
                        ? 'Quyền camera đang bị chặn'
                        : camStatus === 'unavailable'
                        ? 'Chưa phát hiện camera'
                        : 'Bật camera để vào đấu trường'}
                    </p>
                    <p className="text-xs text-[#525D56] leading-relaxed">
                      Đặt máy chếch 45° ngang tầm hông sao cho thấy rõ vai và ngực khi hạ
                      người chống đẩy. Video chỉ truyền trực tiếp giữa 2 người chơi, không lưu
                      lên máy chủ.
                    </p>
                  </div>
                )}
              </div>

              <div className="p-4 border-t border-[#E8ECE8] flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-[#525D56]">
                  Trạng thái:{' '}
                  <strong className="font-medium text-[#171C19]">
                    {camStatus === 'ready'
                      ? 'Camera sẵn sàng'
                      : camStatus === 'requesting'
                      ? 'Đang xin quyền'
                      : camStatus === 'denied'
                      ? 'Bị từ chối quyền'
                      : camStatus === 'unavailable'
                      ? 'Không có camera'
                      : 'Chưa bật'}
                  </strong>
                </span>

                {camStatus === 'ready' ? (
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#525D56] hover:text-[#171C19] bg-[#EFF2EF] rounded-lg transition-colors cursor-pointer"
                  >
                    <CameraOff className="w-3.5 h-3.5" />
                    Tắt camera
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={requestCamera}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1E563B] hover:bg-[#17432E] rounded-lg transition-colors cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    Cấp quyền & bật camera
                  </button>
                )}
              </div>
            </div>

            {camError && (
              <p className="text-xs text-[#B91C1C] leading-relaxed" role="alert">
                {camError}
              </p>
            )}
          </div>

          {/* Right: Player Name, Mode, Create/Join Room */}
          <div className="lg:col-span-6 space-y-5">
            <div className="bg-white border border-[#DFE4DF] rounded-xl p-5 sm:p-6 space-y-5">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#525D56]">Tên hiển thị của bạn</span>
                <input
                  type="text"
                  maxLength={32}
                  value={playerName}
                  onChange={(e) => onChangePlayerName(e.target.value)}
                  placeholder="Ví dụ: Khang"
                  className="w-full px-3 py-2 text-sm text-[#171C19] bg-[#F6F7F6] border border-[#D4DBD5] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E563B]/30 focus:border-[#1E563B]"
                />
              </label>

              <div className="space-y-2">
                <span className="text-xs font-medium text-[#525D56]">Chế độ thi đấu</span>
                <div className="grid grid-cols-3 gap-2">
                  {ARENA_MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMode(m.id)}
                      aria-pressed={mode === m.id}
                      className={`py-2 px-3 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                        mode === m.id
                          ? 'bg-[#1E563B] text-white border-[#1E563B]'
                          : 'bg-white text-[#525D56] border-[#DFE4DF] hover:text-[#171C19]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-[#6D7871]">{modeConfig.hint}</p>
              </div>

              <div className="pt-2 border-t border-[#E8ECE8] space-y-2.5">
                <button
                  type="button"
                  onClick={handleFindRandomMatch}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1E563B] hover:bg-[#17432E] rounded-lg transition-colors cursor-pointer"
                >
                  <Shuffle className="w-4 h-4" />
                  Ghép trận ngẫu nhiên
                </button>

                <button
                  type="button"
                  onClick={handleCreateRoom}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-[#1E563B] bg-[#E9F1EC] hover:bg-[#DAE8DF] rounded-lg transition-colors cursor-pointer"
                >
                  <Swords className="w-4 h-4" />
                  Tạo phòng riêng (Mã phòng)
                </button>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={joinInput}
                    onChange={(e) => setJoinInput(e.target.value)}
                    placeholder="Nhập mã phòng (VD: CALI-4829)"
                    aria-label="Mã phòng đối thủ"
                    className="flex-1 min-w-0 px-3 py-2 font-mono text-sm text-[#171C19] bg-[#F6F7F6] border border-[#D4DBD5] rounded-lg uppercase focus:outline-none focus:ring-2 focus:ring-[#1E563B]/30 focus:border-[#1E563B]"
                  />
                  <button
                    type="button"
                    onClick={handleJoinRoom}
                    className="px-4 py-2 text-sm font-medium text-[#171C19] bg-[#EFF2EF] hover:bg-[#E2E7E2] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Vào phòng
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleStartSoloPractice}
                  className="w-full py-2 text-xs font-medium text-[#525D56] hover:text-[#1E563B] transition-colors cursor-pointer"
                >
                  Hoặc tự kiểm tra đếm rep với camera trước (Solo)
                </button>
              </div>

              {connectionError && (
                <p className="text-xs text-[#B91C1C]" role="alert">
                  {connectionError}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ACTIVE / WAITING / COUNTDOWN / FINISHED STAGE */}
      {stage !== 'lobby' && (
        <div className="space-y-6">
          {/* Room & Match Top Strip */}
          <div className="bg-white border border-[#DFE4DF] rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5">
              {role === 'solo' ? (
                <p className="text-sm font-semibold text-[#171C19]">
                  Tự tập kiểm tra camera · {modeConfig.label}
                </p>
              ) : isMatchmaking ? (
                <>
                  <p className="text-xs text-[#6D7871]">
                    Ghép trận ngẫu nhiên · {modeConfig.label}
                  </p>
                  <div className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 text-[#1E563B] animate-spin shrink-0" />
                    <span className="text-base font-semibold text-[#171C19]">
                      Đang tìm đối thủ thật...
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-xs text-[#6D7871]">
                    {matchSource === 'random' ? 'Ghép ngẫu nhiên' : 'Mã phòng'} · {modeConfig.label}
                  </p>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xl font-bold text-[#171C19] tracking-wide">
                      {roomCode || 'LIVE'}
                    </span>
                    {matchSource === 'room' && roomCode && (
                      <button
                        type="button"
                        onClick={handleCopyInvite}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#1E563B] bg-[#E9F1EC] hover:bg-[#DAE8DF] rounded-md transition-colors cursor-pointer"
                      >
                        {copiedLink ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            Đã sao chép link
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Sao chép link mời
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </>
              )}
              {connectionStatus && role !== 'solo' && (
                <p className="text-xs text-[#525D56]">{connectionStatus}</p>
              )}
            </div>

            <div className="flex items-center gap-4">
              {isMatchmaking && (
                <button
                  type="button"
                  onClick={handleLeaveArena}
                  className="px-3.5 py-2 text-xs font-medium text-[#525D56] hover:text-[#171C19] bg-[#EFF2EF] hover:bg-[#E2E7E2] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  Hủy ghép trận
                </button>
              )}
              <div className="text-right">
                <p className="text-xs text-[#6D7871]">
                  {isMatchmaking
                    ? 'Đã chờ'
                    : stage === 'countdown'
                    ? 'Bắt đầu sau'
                    : stage === 'finished'
                    ? 'Kết quả'
                    : 'Thời gian'}
                </p>
                <p className="font-mono text-3xl font-semibold text-[#171C19] tabular-nums">
                  {isMatchmaking
                    ? formatTimerSeconds(queueElapsedSec)
                    : stage === 'countdown'
                    ? countdown
                    : stage === 'finished' && lastResult
                    ? formatArenaResultLabel(lastResult)
                    : formatTimerSeconds(timeLeft)}
                </p>
              </div>
            </div>
          </div>

          {connectionError && (
            <p className="text-xs text-[#B91C1C]" role="alert">
              {connectionError}
            </p>
          )}

          {/* Split Video Arena */}
          <div
            className={`grid grid-cols-1 ${
              role === 'solo' ? 'max-w-2xl mx-auto' : 'lg:grid-cols-2'
            } gap-6 items-stretch`}
          >
            {/* Local Player */}
            <div className="bg-white border border-[#DFE4DF] rounded-xl overflow-hidden flex flex-col">
              <div
                className={`relative ${
                  role === 'solo' ? 'aspect-[16/9]' : 'aspect-[16/10]'
                } bg-[#EAEFEA] overflow-hidden`}
              >
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover scale-x-[-1] ${
                    camStatus === 'ready' ? 'block' : 'hidden'
                  }`}
                />
                {camStatus !== 'ready' && (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center gap-2">
                    <CameraOff className="w-7 h-7 text-[#6D7871]" strokeWidth={1.5} />
                    <p className="text-xs text-[#525D56]">
                      Chưa bật camera — bạn vẫn đếm bằng phím Space hoặc nút +1 Rep.
                    </p>
                    <button
                      type="button"
                      onClick={requestCamera}
                      className="mt-1 px-3 py-1.5 text-xs font-medium text-white bg-[#1E563B] rounded-lg cursor-pointer"
                    >
                      Bật camera
                    </button>
                  </div>
                )}

                {camStatus === 'ready' && autoDetect && stage === 'active' && (
                  <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/75 via-black/35 to-transparent text-white flex items-center justify-between gap-3">
                    <span className="text-xs font-medium">
                      {motionPhase === 'down'
                        ? 'Đang hạ xuống'
                        : motionPhase === 'up'
                        ? 'Đang đẩy lên'
                        : 'Sẵn sàng'}
                    </span>
                    <div className="w-28 h-1.5 rounded-full bg-white/30 overflow-hidden">
                      <div
                        className="h-full bg-white transition-all duration-100"
                        style={{ width: `${depthPercent}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 flex items-center justify-between gap-4 border-t border-[#E8ECE8]">
                <div className="min-w-0">
                  <p className="text-xs text-[#6D7871] truncate">
                    {playerName.trim() || 'Bạn'}
                  </p>
                  <p className="flex items-baseline gap-1.5">
                    <span className="font-mono text-3xl font-bold text-[#1E563B] tabular-nums leading-none">
                      {myReps}
                    </span>
                    <span className="text-xs font-medium text-[#525D56]">rep</span>
                  </p>
                </div>

                {stage === 'active' ? (
                  <button
                    type="button"
                    onClick={registerRep}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-[#1E563B] hover:bg-[#17432E] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    1 Rep (Space)
                  </button>
                ) : stage === 'waiting' && role !== 'solo' && !isMatchmaking ? (
                  <button
                    type="button"
                    onClick={handleToggleReady}
                    className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      myReady
                        ? 'bg-[#E9F1EC] text-[#1E563B]'
                        : 'bg-[#1E563B] text-white hover:bg-[#17432E]'
                    }`}
                  >
                    {myReady ? 'Đã sẵn sàng' : 'Sẵn sàng'}
                  </button>
                ) : null}
              </div>

              {modeConfig.targetReps && (
                <div className="px-4 pb-4">
                  <div className="h-1.5 w-full bg-[#EFF2EF] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#1E563B] transition-all duration-150"
                      style={{ width: `${myPct}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Remote Opponent */}
            {role !== 'solo' && (
              <div className="bg-white border border-[#DFE4DF] rounded-xl overflow-hidden flex flex-col">
                <div className="relative aspect-[16/10] bg-[#EAEFEA] overflow-hidden flex items-center justify-center">
                  <video
                    ref={remoteVideoRef}
                    autoPlay
                    playsInline
                    className={`w-full h-full object-cover ${
                      opponentConnected ? 'block' : 'hidden'
                    }`}
                  />
                  {!opponentConnected && (
                    <div className="p-6 text-center space-y-2 max-w-xs">
                      {isMatchmaking ? (
                        <>
                          <Loader2 className="w-8 h-8 mx-auto text-[#1E563B] animate-spin" strokeWidth={1.6} />
                          <p className="text-sm font-semibold text-[#171C19]">
                            Đang chờ người chơi cùng ghép...
                          </p>
                          <p className="text-xs text-[#525D56] leading-relaxed">
                            Hệ thống sẽ tự động kết nối ngay khi có một người chơi thật khác bấm{' '}
                            <strong>Ghép trận ngẫu nhiên</strong> ở chế độ{' '}
                            <strong>{modeConfig.label}</strong>.
                          </p>
                        </>
                      ) : (
                        <>
                          <Users className="w-8 h-8 mx-auto text-[#6D7871]" strokeWidth={1.5} />
                          <p className="text-sm font-semibold text-[#171C19]">
                            Đang chờ đối thủ vào phòng
                          </p>
                          <p className="text-xs text-[#525D56]">
                            Gửi mã phòng <strong>{roomCode}</strong> hoặc bấm “Sao chép link mời” để
                            bạn của bạn mở và vào solo trực tiếp.
                          </p>
                        </>
                      )}
                    </div>
                  )}
                </div>

                <div className="p-4 flex items-center justify-between gap-4 border-t border-[#E8ECE8]">
                  <div className="min-w-0">
                    <p className="text-xs text-[#6D7871] truncate">{opponentName}</p>
                    <p className="flex items-baseline gap-1.5">
                      <span className="font-mono text-3xl font-bold text-[#171C19] tabular-nums leading-none">
                        {opponentReps}
                      </span>
                      <span className="text-xs font-medium text-[#525D56]">rep</span>
                    </p>
                  </div>

                  {stage === 'waiting' && (
                    <span className="text-xs font-medium text-[#525D56]">
                      {opponentConnected
                        ? opponentReady
                          ? 'Đã sẵn sàng'
                          : 'Chưa sẵn sàng'
                        : 'Chưa vào'}
                    </span>
                  )}
                </div>

                {modeConfig.targetReps && (
                  <div className="px-4 pb-4">
                    <div className="h-1.5 w-full bg-[#EFF2EF] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#525D56] transition-all duration-150"
                        style={{ width: `${oppPct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Controls footer bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-[#DFE4DF] rounded-xl p-4">
            <label className="inline-flex items-center gap-2 text-xs text-[#525D56] cursor-pointer">
              <input
                type="checkbox"
                checked={autoDetect}
                onChange={(e) => setAutoDetect(e.target.checked)}
                className="accent-[#1E563B]"
              />
              Tự đếm rep bằng camera (theo chuyển động lên/xuống)
            </label>

            <div className="flex items-center gap-2">
              {stage === 'waiting' && role === 'host' && !isMatchmaking && (
                <button
                  type="button"
                  disabled={!opponentConnected}
                  onClick={handleHostStartMatch}
                  className="px-5 py-2 text-sm font-medium text-white bg-[#1E563B] hover:bg-[#17432E] disabled:opacity-45 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
                >
                  Bắt đầu trận đấu
                </button>
              )}

              {stage === 'finished' && (
                <button
                  type="button"
                  onClick={handleRematch}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#1E563B] hover:bg-[#17432E] rounded-lg transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Đấu lại
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Match History */}
      {arenaHistory.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-[#171C19]">
            Lịch sử Arena gần đây
          </h2>
          <div className="bg-white border border-[#DFE4DF] rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#DFE4DF] text-xs text-[#6D7871]">
                  <th className="text-left font-medium px-4 py-2.5">Ngày</th>
                  <th className="text-left font-medium px-3 py-2.5">Đối thủ</th>
                  <th className="text-left font-medium px-3 py-2.5">Chế độ</th>
                  <th className="text-right font-medium px-3 py-2.5">Tỉ số</th>
                  <th className="text-right font-medium px-4 py-2.5">Kết quả</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1EE]">
                {arenaHistory.slice(0, 10).map((m) => (
                  <tr key={m.id} className="hover:bg-[#F8FAF8]">
                    <td className="px-4 py-2.5 text-xs text-[#525D56] tabular-nums">
                      {formatShortDateVi(m.dateIso)}
                    </td>
                    <td className="px-3 py-2.5 text-xs font-medium text-[#171C19]">
                      {m.opponentName}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-[#525D56]">
                      {getArenaModeConfig(m.mode).label}
                    </td>
                    <td className="px-3 py-2.5 text-right text-xs text-[#171C19] tabular-nums">
                      {m.result === 'solo' ? (
                        <>
                          <span className="font-mono font-medium">{m.myReps}</span>{' '}
                          <span className="text-[#525D56]">rep</span>
                        </>
                      ) : (
                        <span className="font-mono font-medium">
                          {m.myReps} - {m.opponentReps}
                        </span>
                      )}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right text-xs font-semibold ${
                        m.result === 'win'
                          ? 'text-[#1E563B]'
                          : m.result === 'loss'
                          ? 'text-[#B91C1C]'
                          : 'text-[#525D56]'
                      }`}
                    >
                      {formatArenaResultLabel(m.result)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
