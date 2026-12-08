import React, { useState } from 'react';
import { getCharactersForLocation, getCharacterSpec, type CharacterId } from '../game/characters';
import { getLocationSpec, LOCATION_LIST, type LocationId } from '../game/locations';
import { type TransportMode, type WsConnectionStatus } from '../game/multiplayerClient';
import {
  type LobbyPlayerInfo,
  type PlayerSlotNumber,
  type PublicRoomSummary,
  type RoomSnapshot,
} from '../game/multiplayerProtocol';
import { getWeaponsForLocation, getWeaponSpec, type WeaponId } from '../game/weapons';
import { CharacterIcon } from './CharacterIcon';
import { LocationIcon } from './LocationIcon';
import { WeaponIcon } from './WeaponIcon';

interface MultiplayerLobbyPanelProps {
  wsStatus: WsConnectionStatus;
  transportMode: TransportMode;
  mpBusy: boolean;
  playerName: string;
  onChangeName: (name: string) => void;
  room: RoomSnapshot | null;
  mySlot: PlayerSlotNumber | null;
  publicRooms: PublicRoomSummary[];
  mpError: string | null;
  selectedLocation: LocationId;
  selectedCharacter: CharacterId;
  selectedWeapon: WeaponId;
  onSelectLocation: (loc: LocationId) => void;
  onSelectCharacter: (char: CharacterId) => void;
  onSelectWeapon: (weapon: WeaponId) => void;
  onCreateRoom: () => void;
  onQuickMatch: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onToggleReady: () => void;
  onRefreshRooms: () => void;
}

const SlotCard: React.FC<{
  slotNum: PlayerSlotNumber;
  info: LobbyPlayerInfo | null;
  isMe: boolean;
}> = ({ slotNum, info, isMe }) => {
  if (!info) {
    return (
      <div
        data-testid={`mp-slot-${slotNum}`}
        className="rounded-md border border-dashed border-amber-900/60 bg-[#120b05]/85 p-2.5 flex flex-col justify-center min-h-[74px]"
      >
        <div className="text-[10px] font-mono-num uppercase text-amber-400/70">
          Pemain {slotNum}
        </div>
        <div className="text-xs text-amber-200/65 mt-0.5">Menunggu lawan bergabung...</div>
      </div>
    );
  }

  const charSpec = getCharacterSpec(info.character);
  const weaponSpec = getWeaponSpec(info.weapon);

  return (
    <div
      data-testid={`mp-slot-${slotNum}`}
      className={`rounded-md border p-2.5 min-h-[74px] ${
        isMe
          ? 'border-cyan-400/75 bg-[#111927]/95'
          : 'border-rose-500/65 bg-[#1e1010]/95'
      }`}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="font-display text-xs font-bold text-amber-50 truncate">
          {info.name} {isMe ? '(KAMU)' : ''}
        </span>
        <span
          className={`text-[9px] font-mono-num font-bold px-1.5 py-0.5 rounded shrink-0 ${
            info.ready
              ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/50'
              : 'bg-slate-800 text-slate-300'
          }`}
        >
          {info.ready ? 'SIAP' : 'MEMILIH'}
        </span>
      </div>
      <div className="flex items-center gap-2 mt-1.5 text-[11px] text-amber-100/90">
        <span className="flex items-center gap-1 truncate">
          <CharacterIcon character={info.character} className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{charSpec.name}</span>
        </span>
        <span className="text-amber-500/60">·</span>
        <span className="flex items-center gap-1 truncate">
          <WeaponIcon weapon={info.weapon} className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{weaponSpec.name}</span>
        </span>
      </div>
    </div>
  );
};

export const MultiplayerLobbyPanel: React.FC<MultiplayerLobbyPanelProps> = ({
  wsStatus,
  transportMode,
  mpBusy,
  playerName,
  onChangeName,
  room,
  mySlot,
  publicRooms,
  mpError,
  selectedLocation,
  selectedCharacter,
  selectedWeapon,
  onSelectLocation,
  onSelectCharacter,
  onSelectWeapon,
  onCreateRoom,
  onQuickMatch,
  onJoinRoom,
  onLeaveRoom,
  onToggleReady,
  onRefreshRooms,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const activeLoc = getLocationSpec(room ? room.location : selectedLocation);
  const characters = getCharactersForLocation(activeLoc.id);
  const weapons = getWeaponsForLocation(activeLoc.id);
  const meInfo = room && mySlot ? room.players[mySlot] : null;
  const myReady = Boolean(meInfo?.ready);
  const bothPresent = Boolean(room?.players[1] && room?.players[2]);
  const readyCount = (room?.players[1]?.ready ? 1 : 0) + (room?.players[2]?.ready ? 1 : 0);

  const handleCopyInvite = () => {
    if (!room) return;
    const url = `${window.location.origin}/?room=${room.code}`;
    navigator.clipboard?.writeText(url).catch(() => undefined);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  if (room) {
    const isHost = mySlot === 1;
    return (
      <div className="max-w-[396px] space-y-2.5">
        {/* Room Code & Leave Bar */}
        <div className="flex items-center justify-between gap-2 bg-[#1a1109]/95 border border-amber-500/50 rounded-md px-3 py-2">
          <div>
            <div className="text-[10px] font-mono-num uppercase text-amber-300/80">
              Kode Room {isHost ? '· HOST' : '· TAMU'}
            </div>
            <div
              data-testid="mp-room-code"
              className="font-mono-num text-lg font-bold tracking-widest text-amber-300 leading-tight"
            >
              {room.code}
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyInvite}
              className="px-2.5 py-1.5 rounded border border-amber-700/80 bg-[#2a190a] hover:border-amber-400 text-[11px] font-semibold text-amber-100 cursor-pointer"
            >
              {copied ? 'Tersalin!' : 'Salin Link'}
            </button>
            <button
              type="button"
              data-testid="mp-leave-room"
              onClick={onLeaveRoom}
              className="px-2.5 py-1.5 rounded border border-rose-800/80 bg-rose-950/70 hover:border-rose-400 text-[11px] font-semibold text-rose-200 cursor-pointer"
            >
              Keluar
            </button>
          </div>
        </div>

        {mpError && (
          <div className="px-2.5 py-1.5 rounded bg-rose-950/90 border border-rose-500/60 text-xs text-rose-200">
            {mpError}
          </div>
        )}

        {room.disconnectNotice && (
          <div className="px-2.5 py-1.5 rounded bg-amber-950/90 border border-amber-500/60 text-xs text-amber-200">
            {room.disconnectNotice}
          </div>
        )}

        {/* Slot 1 vs Slot 2 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          <SlotCard slotNum={1} info={room.players[1]} isMe={mySlot === 1} />
          <SlotCard slotNum={2} info={room.players[2]} isMe={mySlot === 2} />
        </div>

        {/* Location Selector (Host controls arena) */}
        <div>
          <div className="flex items-baseline justify-between mb-1">
            <span className="text-[11px] font-mono-num uppercase tracking-wider text-amber-300 font-semibold">
              Arena Duel {!isHost && '(Dipilih Host)'}
            </span>
            <span className="text-[10px] font-mono-num text-amber-200/80">
              {activeLoc.shortName}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Pilih arena multiplayer">
            {LOCATION_LIST.map((loc) => {
              const active = loc.id === room.location;
              return (
                <button
                  key={loc.id}
                  type="button"
                  disabled={!isHost}
                  aria-pressed={active}
                  onClick={() => onSelectLocation(loc.id)}
                  className={`flex items-center justify-center gap-1 px-2 py-1.5 rounded border text-[11px] font-semibold transition-colors ${
                    active
                      ? 'bg-[#2a190a]/95 border-amber-400 text-amber-50'
                      : 'bg-[#170f08]/90 border-amber-900/65 text-amber-200/80'
                  } ${isHost ? 'cursor-pointer hover:border-amber-500/75' : 'opacity-75 cursor-not-allowed'}`}
                >
                  <LocationIcon location={loc.id} className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{loc.shortName}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Character & Weapon Selector for My Slot */}
        <div>
          <div className="text-[11px] font-mono-num uppercase tracking-wider text-amber-300 font-semibold mb-1">
            Tokoh Kamu
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {characters.map((c) => {
              const active = c.id === (meInfo?.character ?? selectedCharacter);
              return (
                <button
                  key={c.id}
                  type="button"
                  data-mp-character={c.id}
                  aria-pressed={active}
                  onClick={() => onSelectCharacter(c.id)}
                  className={`flex items-center gap-1.5 px-2 py-1.5 rounded border text-left text-[11px] font-semibold cursor-pointer ${
                    active
                      ? 'bg-[#2a190a]/95 border-amber-400 text-amber-50'
                      : 'bg-[#170f08]/90 border-amber-900/65 text-amber-200/85 hover:border-amber-500/75'
                  }`}
                >
                  <CharacterIcon character={c.id} className="w-4 h-4 shrink-0" />
                  <span className="truncate">{c.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="text-[11px] font-mono-num uppercase tracking-wider text-amber-300 font-semibold mb-1">
            Senjata Kamu
          </div>
          <div className={`grid gap-1.5 ${weapons.length <= 2 ? 'grid-cols-2' : 'grid-cols-4'}`}>
            {weapons.map((w) => {
              const active = w.id === (meInfo?.weapon ?? selectedWeapon);
              return (
                <button
                  key={w.id}
                  type="button"
                  data-mp-weapon={w.id}
                  aria-pressed={active}
                  onClick={() => onSelectWeapon(w.id)}
                  className={`flex flex-col items-center gap-0.5 px-1.5 py-1.5 rounded border text-[10px] font-semibold cursor-pointer ${
                    active
                      ? 'bg-[#2a190a]/95 border-amber-400 text-amber-50'
                      : 'bg-[#170f08]/90 border-amber-900/65 text-amber-200/85 hover:border-amber-500/75'
                  }`}
                >
                  <WeaponIcon weapon={w.id} className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate max-w-full">{w.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Ready CTA */}
        <button
          type="button"
          data-testid="mp-ready-btn"
          aria-pressed={myReady}
          onClick={onToggleReady}
          className={`w-full py-2.5 px-3 rounded-md font-display font-bold text-sm tracking-wide transition-colors cursor-pointer ${
            myReady
              ? 'bg-emerald-500 hover:bg-emerald-400 text-stone-950'
              : 'bg-amber-500 hover:bg-amber-400 text-stone-950'
          }`}
        >
          {myReady
            ? bothPresent
              ? `Siap! Menunggu Lawan (${readyCount}/2)`
              : 'Siap! Menunggu Lawan Masuk...'
            : bothPresent
            ? `Siap Duel (${readyCount}/2)`
            : 'Tandai Siap (Menunggu Lawan)'}
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-[396px] space-y-2.5">
      {/* Connection & Player Name */}
      <div className="bg-[#170f08]/95 border border-amber-900/70 rounded-md p-2.5 space-y-2">
        <div className="flex items-center justify-between text-[10px] font-mono-num">
          <span className="uppercase tracking-wider text-amber-300 font-semibold">
            {transportMode === 'p2p' ? 'Lobby PvP P2P' : 'Lobby PvP Real-Time'}
          </span>
          <span
            data-testid="mp-ws-status"
            className={
              wsStatus === 'connected'
                ? 'text-emerald-400'
                : wsStatus === 'connecting'
                ? 'text-amber-300'
                : 'text-rose-400'
            }
          >
            {wsStatus === 'connected'
              ? transportMode === 'p2p'
                ? 'P2P Terhubung'
                : 'Server Terhubung'
              : wsStatus === 'connecting'
              ? 'Menghubungkan...'
              : 'Terputus'}
          </span>
        </div>

        <div>
          <label
            htmlFor="mp-player-name"
            className="block text-[10px] font-mono-num text-amber-200/80 mb-1"
          >
            Nama Petarung
          </label>
          <input
            id="mp-player-name"
            data-testid="mp-player-name"
            type="text"
            maxLength={20}
            value={playerName}
            onChange={(e) => onChangeName(e.target.value)}
            placeholder="Petarung"
            className="w-full px-2.5 py-1.5 rounded bg-[#0d0804] border border-amber-900/80 focus:border-amber-400 focus:outline-none text-xs text-amber-50"
          />
        </div>

        {mpError && (
          <div className="px-2.5 py-1.5 rounded bg-rose-950/90 border border-rose-500/60 text-xs text-rose-200">
            {mpError}
          </div>
        )}

        <div className={transportMode === 'p2p' ? 'grid grid-cols-1' : 'grid grid-cols-2 gap-2'}>
          <button
            type="button"
            data-testid="mp-create-room"
            disabled={mpBusy}
            onClick={onCreateRoom}
            className="py-2 px-3 rounded-md bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-stone-950 font-display font-bold text-xs tracking-wide cursor-pointer disabled:cursor-wait"
          >
            {mpBusy ? 'Menyiapkan Room...' : 'Buat Room'}
          </button>
          {transportMode !== 'p2p' && (
            <button
              type="button"
              data-testid="mp-quickmatch"
              disabled={mpBusy}
              onClick={onQuickMatch}
              className="py-2 px-3 rounded-md border border-amber-500/70 bg-[#2a190a] hover:border-amber-400 disabled:opacity-60 text-amber-100 font-display font-bold text-xs tracking-wide cursor-pointer disabled:cursor-wait"
            >
              Cari Lawan
            </button>
          )}
        </div>
      </div>

      {/* Join by Code */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (joinCode.trim() && !mpBusy) onJoinRoom(joinCode.trim());
        }}
        className="flex gap-1.5"
      >
        <label htmlFor="mp-join-code-input" className="sr-only">
          Kode Room
        </label>
        <input
          id="mp-join-code-input"
          data-testid="mp-join-code-input"
          type="text"
          maxLength={8}
          value={joinCode}
          onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
          placeholder="Masukkan Kode Room..."
          className="flex-1 px-2.5 py-1.5 rounded-md bg-[#120b05]/95 border border-amber-900/75 focus:border-amber-400 focus:outline-none font-mono-num text-xs uppercase tracking-wider text-amber-50"
        />
        <button
          type="submit"
          data-testid="mp-join-room-btn"
          disabled={!joinCode.trim() || mpBusy}
          className="px-3.5 py-1.5 rounded-md bg-cyan-500 hover:bg-cyan-400 disabled:opacity-45 text-slate-950 font-display font-bold text-xs cursor-pointer disabled:cursor-not-allowed"
        >
          {mpBusy ? '...' : 'Gabung'}
        </button>
      </form>

      {/* Live Public Rooms List (WS) or P2P Invite Guide (Netlify Static) */}
      {transportMode === 'p2p' ? (
        <div
          data-testid="mp-p2p-guide"
          className="bg-[#170f08]/92 border border-cyan-500/35 rounded-md p-2.5 text-[11px] text-amber-100/85 leading-relaxed"
        >
          Hosting statis terdeteksi (mode <span className="text-cyan-300 font-semibold">WebRTC P2P</span>): klik <span className="text-amber-300 font-semibold">Buat Room</span> lalu bagikan <span className="text-amber-300 font-semibold">Kode Room / Salin Link</span> ke lawan agar bisa bergabung langsung.
        </div>
      ) : (
        <div className="bg-[#170f08]/92 border border-amber-900/65 rounded-md p-2.5">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-mono-num uppercase tracking-wider text-amber-300 font-semibold">
              Room Terbuka ({publicRooms.length})
            </span>
            <button
              type="button"
              onClick={onRefreshRooms}
              className="text-[10px] font-mono-num text-amber-300/80 hover:text-amber-200 cursor-pointer"
            >
              Segarkan
            </button>
          </div>

          {publicRooms.length === 0 ? (
            <div className="text-[11px] text-amber-200/65 py-1.5">
              Belum ada room menunggu. Klik &quot;Buat Room&quot; atau &quot;Cari Lawan&quot;.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-28 overflow-y-auto pr-0.5">
              {publicRooms.map((r) => {
                const locSpec = getLocationSpec(r.location);
                return (
                  <div
                    key={r.code}
                    className="flex items-center justify-between gap-2 px-2 py-1.5 rounded bg-[#100904] border border-amber-900/50"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-amber-100 truncate">
                        {r.hostName}{' '}
                        <span className="font-mono-num text-[10px] text-amber-400">
                          #{r.code}
                        </span>
                      </div>
                      <div className="text-[10px] text-amber-200/70 truncate">
                        {locSpec.shortName} · 1/2 Pemain
                      </div>
                    </div>
                    <button
                      type="button"
                      data-join-room={r.code}
                      onClick={() => onJoinRoom(r.code)}
                      className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-stone-950 font-display font-bold text-[11px] shrink-0 cursor-pointer"
                    >
                      Gabung
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
