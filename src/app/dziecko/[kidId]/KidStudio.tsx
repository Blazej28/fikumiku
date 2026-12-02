"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Fiku, { type FikuMood } from "@/components/Fiku";
import type { Kid, Page } from "@/lib/types";

type Msg = { role: "user" | "assistant"; text: string };
type Drawing = { pageId: string; image: string; title: string; named?: boolean };
type Art = { id: string; image: string; title: string };
type StoryPage = { id: string; text: string; image: string | null; failed?: boolean };
type StoryState = { title: string; pages: StoryPage[]; index: number };

// Minimal typing for the browser speech API (not in TS's DOM lib everywhere).
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};

function getRecognition(): Recognition | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  const C = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return C ? new C() : null;
}

// Fiku's warm voice comes from the server (OpenAI); the browser voice is the fallback.
let playing: HTMLAudioElement | null = null;
let speakId = 0;

function stopSpeaking() {
  speakId++;
  playing?.pause();
  playing = null;
  if (typeof window !== "undefined") window.speechSynthesis?.cancel();
}

function browserSpeak(text: string, onEnd: () => void) {
  if (typeof window === "undefined" || !window.speechSynthesis) return onEnd();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "pl-PL";
  u.rate = 0.95;
  u.pitch = 1.25;
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang.startsWith("pl"));
  if (voice) u.voice = voice;
  u.onend = onEnd;
  u.onerror = onEnd;
  window.speechSynthesis.speak(u);
}

async function speak(text: string, onEnd: () => void, kidId?: string) {
  stopSpeaking();
  const id = speakId;
  try {
    const res = await fetch("/api/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, kid_id: kidId }) });
    if (id !== speakId) return;
    if (res.status === 200) {
      const url = URL.createObjectURL(await res.blob());
      if (id !== speakId) return URL.revokeObjectURL(url);
      const audio = new Audio(url);
      playing = audio;
      const done = () => {
        URL.revokeObjectURL(url);
        if (playing === audio) playing = null;
        onEnd();
      };
      audio.onended = done;
      audio.onerror = done;
      await audio.play();
      return;
    }
  } catch {
    if (id !== speakId) return;
  }
  browserSpeak(text, onEnd);
}

function printImage(src: string) {
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(`<!doctype html><title>Kolorowanka</title><style>@page{size:A4;margin:10mm}body{margin:0;display:grid;place-items:center;height:100vh}img{max-width:100%;max-height:100%}</style><img src="${src}" onload="setTimeout(()=>{print()},200)">`);
  w.document.close();
}

export default function KidStudio({ kid, gallery: initialGallery, artworks }: { kid: Kid; gallery: Drawing[]; artworks: Art[] }) {
  const greeting = `Cześć ${kid.name}! Jestem Fiku. Co chcesz dziś pokolorować?`;
  const [mood, setMood] = useState<FikuMood>("idle");
  const [bubble, setBubble] = useState(greeting);
  const [heard, setHeard] = useState("");
  const [history, setHistory] = useState<Msg[]>([{ role: "assistant", text: greeting }]);
  const [current, setCurrent] = useState<Drawing | null>(null);
  const [gallery, setGallery] = useState(initialGallery);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const [canListen, setCanListen] = useState(true);
  // Story mode: Fiku writes a short tale and draws a picture for every page.
  const [awaitingStory, setAwaitingStory] = useState(false);
  const [asHero, setAsHero] = useState(Boolean(kid.hero));
  const [story, setStory] = useState<StoryState | null>(null);
  const recRef = useRef<Recognition | null>(null);
  const greeted = useRef(false);

  useEffect(() => {
    setCanListen(Boolean(getRecognition()));
    window.speechSynthesis?.getVoices();
    return () => stopSpeaking();
  }, []);

  const say = useCallback((t: string, after: FikuMood = "idle") => {
    setBubble(t);
    setMood("talking");
    speak(t, () => setMood(after), kid.id);
  }, [kid.id]);

  const drawPage = useCallback(async (pageId: string, title: string) => {
    setMood("drawing");
    setCurrent(null);
    try {
      const res = await fetch(`/api/pages/${pageId}/generate`, { method: "POST" });
      if (res.status === 402) {
        say("Ojej, skończyły mi się kredki. Poproś mamę, żeby je doładowała, a od razu narysuję!");
        return;
      }
      const page: Page & { error?: string } = await res.json();
      if (!res.ok || page.status !== "done" || !page.image_path) throw new Error(page.error ?? "");
      const d = { pageId, image: page.image_path, title, named: current?.pageId === pageId ? current.named : false };
      setCurrent(d);
      setGallery((g) => [d, ...g.filter((x) => x.pageId !== pageId)]);
      setMood("happy");
      setBubble("Ta-dam!");
      await new Promise((r) => setTimeout(r, 1800));
      say("Gotowe! Możesz ją wydrukować i kolorować.");
    } catch {
      say("Ojej, kredka mi się złamała. Spróbujmy jeszcze raz!");
    }
  }, [say, current]);

  const addName = useCallback(async () => {
    if (!current) return;
    setMood("drawing");
    try {
      const res = await fetch(`/api/pages/${current.pageId}/name`, { method: "POST" });
      const page: Page & { error?: string } = await res.json();
      if (!res.ok || !page.image_path) throw new Error(page.error ?? "");
      const d = { ...current, image: page.image_path, named: true };
      setCurrent(d);
      setGallery((g) => g.map((x) => (x.pageId === d.pageId ? d : x)));
      say(`Napisałem: ${kid.name}! Możesz pokolorować każdą literkę.`, "happy");
    } catch {
      say("Ojej, nie udało mi się napisać imienia. Spróbujmy jeszcze raz!");
    }
  }, [current, kid.name, say]);

  const readPage = useCallback((st: StoryState, index: number) => {
    const pg = st.pages[index];
    if (pg) say(pg.text);
  }, [say]);

  const startStory = useCallback(async (theme: string) => {
    setAwaitingStory(false);
    setCurrent(null);
    setMood("thinking");
    setBubble("Wymyślam bajkę…");
    try {
      const res = await fetch("/api/stories", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ theme, kid_id: kid.id, source: "kid" }) });
      const data = await res.json();
      if (!res.ok) return say(data.error ?? "Ojej, nie udało mi się wymyślić bajki.");
      const st: StoryState = {
        title: data.project.title,
        index: 0,
        pages: (data.pages as Page[]).sort((a, b) => a.position - b.position).map((p) => ({ id: p.id, text: p.scene, image: null })),
      };
      setStory(st);
      say(`${st.title}. ${st.pages[0]?.text ?? ""}`, "drawing");
      // Draw the pictures one after another; each shows up as soon as it is ready.
      for (const pg of st.pages) {
        try {
          const r = await fetch(`/api/pages/${pg.id}/generate`, { method: "POST" });
          const out: Page = await r.json();
          const image = r.ok && out.status === "done" ? out.image_path : null;
          setStory((cur) => cur && { ...cur, pages: cur.pages.map((x) => (x.id === pg.id ? { ...x, image, failed: !image } : x)) });
        } catch {
          setStory((cur) => cur && { ...cur, pages: cur.pages.map((x) => (x.id === pg.id ? { ...x, failed: true } : x)) });
        }
      }
      setMood((m) => (m === "drawing" ? "happy" : m));
    } catch {
      say("Coś mi się poplątało. Spróbujmy jeszcze raz!");
    }
  }, [kid.id, say]);

  function askForStory() {
    setStory(null);
    setCurrent(null);
    setAwaitingStory(true);
    say("Hura, bajka! Powiedz, o czym ma być. Na przykład o smoku albo o kotku w kosmosie.");
  }

  function turnPage(delta: number) {
    if (!story) return;
    const index = Math.max(0, Math.min(story.pages.length - 1, story.index + delta));
    setStory({ ...story, index });
    readPage(story, index);
  }

  const send = useCallback(async (utterance: string) => {
    const t = utterance.trim();
    if (!t) return setMood("idle");
    if (awaitingStory) return startStory(t);
    const next: Msg[] = [...history, { role: "user", text: t }];
    setHistory(next);
    setMood("thinking");
    setBubble("Hmm…");
    try {
      const res = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kid_id: kid.id, history: next, as_hero: asHero }) });
      const data: { reply?: string; pageId?: string; error?: string } = await res.json();
      const reply = data.reply ?? "Nie usłyszałem dobrze. Powtórzysz?";
      setHistory((h) => [...h, { role: "assistant", text: reply }]);
      if (data.pageId) {
        setBubble(reply);
        setMood("talking");
        speak(reply, () => {}, kid.id);
        drawPage(data.pageId, t);
      } else {
        say(reply);
      }
    } catch {
      say("Coś mi się poplątało. Powiesz jeszcze raz?");
    }
  }, [history, kid.id, say, drawPage, awaitingStory, startStory, asHero]);

  function listen() {
    if (!greeted.current) greeted.current = true;
    stopSpeaking();
    if (mood === "listening") return recRef.current?.stop();
    const rec = getRecognition();
    if (!rec) return setTyping(true);
    recRef.current = rec;
    rec.lang = "pl-PL";
    rec.interimResults = true;
    rec.continuous = false;
    let finalText = "";
    rec.onresult = (e) => {
      const parts = Array.from(e.results);
      const transcript = parts.map((r) => r[0].transcript).join(" ");
      setHeard(transcript);
      if (parts.every((r) => r.isFinal)) finalText = transcript;
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed") {
        setCanListen(false);
        setTyping(true);
        say("Nie słyszę mikrofonu. Poproś mamę, żeby go włączyła, albo napisz do mnie.");
      }
    };
    rec.onend = () => {
      setHeard("");
      if (finalText) send(finalText);
      else setMood((m) => (m === "listening" ? "idle" : m));
    };
    setHeard("");
    setMood("listening");
    setBubble("Słucham…");
    rec.start();
  }

  const busy = mood === "thinking" || mood === "drawing";

  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden" style={{ background: `linear-gradient(180deg, ${kid.color}33 0%, #fff8ee 60%)` }}>
      <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <span className="flex items-center gap-2 rounded-full bg-paper px-4 py-2 text-xl font-black shadow">{kid.avatar} {kid.name}</span>
        <div className="flex items-center gap-2">
          {kid.hero && (
            <button
              onClick={() => setAsHero(!asHero)}
              aria-pressed={asHero}
              className={`rounded-full px-4 py-2 text-base font-black shadow ${asHero ? "bg-sun text-ink" : "bg-paper/70 text-muted"}`}
            >
              🦸 {asHero ? "Ja na obrazku" : "Bez mnie"}
            </button>
          )}
          <button onClick={askForStory} disabled={busy} className="rounded-full bg-grape px-4 py-2 text-base font-black text-white shadow disabled:opacity-50">📖 Bajka</button>
          <Link href="/panel" className="rounded-full bg-paper/70 px-4 py-2 text-sm font-bold text-muted">Wyjdź</Link>
        </div>
      </header>

      <section className="flex flex-1 flex-col items-center justify-center gap-6 px-4 pb-72 pt-2">
        {story ? (
          <div className="grid w-full max-w-2xl justify-items-center gap-3">
            <p className="text-center text-2xl font-black">{story.title}</p>
            {(() => {
              const pg = story.pages[story.index];
              return (
                <>
                  <div className="grid aspect-[210/297] h-[min(38dvh,460px)] place-items-center overflow-hidden rounded-[2rem] border-4 border-paper bg-white shadow-xl">
                    {pg.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={`/api/files/${pg.image}?w=900`} alt="" className="h-full w-full object-contain p-3" />
                    ) : pg.failed ? (
                      <p className="p-4 text-center font-bold text-berry">Ten obrazek się nie udał.</p>
                    ) : (
                      <p className="text-xl font-black text-grape">Rysuję…</p>
                    )}
                  </div>
                  <p className="rounded-3xl bg-paper/90 px-5 py-3 text-center text-lg font-bold shadow">{pg.text}</p>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button onClick={() => turnPage(-1)} disabled={story.index === 0} className="btn-soft text-lg">◀</button>
                    <span className="font-black text-muted">{story.index + 1} / {story.pages.length}</span>
                    <button onClick={() => turnPage(1)} disabled={story.index === story.pages.length - 1} className="btn-soft text-lg">▶</button>
                    <button onClick={() => readPage(story, story.index)} className="btn-soft text-lg">🔊 Czytaj</button>
                    {pg.image && <Link href={`/dziecko/${kid.id}/koloruj?strona=${pg.id}`} className="btn-primary text-lg">🖍️ Koloruj tutaj</Link>}
                    {pg.image && <button onClick={() => printImage(`/api/files/${pg.image}`)} className="btn-soft text-lg">🖨️</button>}
                    <button onClick={() => { setStory(null); setMood("idle"); }} className="text-sm font-bold text-muted underline">Zamknij bajkę</button>
                  </div>
                </>
              );
            })()}
          </div>
        ) : current ? (
          <div className="grid justify-items-center gap-4">
            <div className="overflow-hidden rounded-[2rem] border-4 border-paper bg-white shadow-xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/files/${current.image}?w=900`} alt={current.title} className="aspect-[210/297] h-[min(46dvh,560px)] w-auto object-contain p-3" />
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <Link href={`/dziecko/${kid.id}/koloruj?strona=${current.pageId}`} className="btn-primary text-lg">🖍️ Koloruj tutaj</Link>
              <button onClick={() => printImage(`/api/files/${current.image}`)} className="btn-soft text-lg">🖨️ Drukuj</button>
              <a href={`/api/files/${current.image}?download=1`} className="btn-soft text-lg">⬇ Zapisz</a>
              {!current.named && <button onClick={addName} className="btn-soft text-lg">✨ Moje imię</button>}
              <button onClick={() => drawPage(current.pageId, current.title)} className="btn-soft text-lg">↻ Inna wersja</button>
            </div>
          </div>
        ) : mood === "drawing" ? (
          <div className="grid aspect-[210/297] h-[min(46dvh,560px)] place-items-center rounded-[2rem] border-4 border-dashed border-grape/40 bg-white/60">
            <p className="text-2xl font-black text-grape">Rysuję…</p>
          </div>
        ) : (
          <div className="text-center">
            <p className="text-3xl font-black sm:text-5xl">Powiedz, co narysować!</p>
            <p className="mt-3 text-lg text-muted">Na przykład: „kotek na deskorolce” albo „smok, który piecze ciasto”</p>
          </div>
        )}

        {artworks.length > 0 && !busy && !current && !story && (
          <div className="w-full max-w-3xl">
            <p className="mb-2 text-center font-bold text-muted">Pokolorowane przeze mnie</p>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {artworks.map((a) => (
                <Link key={a.id} href={`/dziecko/${kid.id}/koloruj?praca=${a.id}`} className="h-28 w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-paper bg-white shadow">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/files/${a.image}&w=200`} alt={a.title} className="h-full w-full object-contain" />
                </Link>
              ))}
            </div>
          </div>
        )}

        {gallery.length > 0 && !busy && !current && !story && (
          <div className="w-full max-w-3xl">
            <p className="mb-2 text-center font-bold text-muted">Moje kolorowanki</p>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {gallery.map((g) => (
                <button key={g.pageId} onClick={() => setCurrent(g)} className="h-28 w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-paper bg-white shadow">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/files/${g.image}?w=200`} alt={g.title} className="h-full w-full object-contain" />
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Fiku in the corner with a speech bubble */}
      <div className="pointer-events-none fixed bottom-3 left-2 z-10 sm:bottom-4 sm:left-6">
        <Fiku mood={mood} size={84} />
      </div>
      <div className="fixed inset-x-3 bottom-[150px] z-10 rounded-3xl rounded-bl-md bg-paper px-5 py-3 text-base font-bold shadow-lg sm:inset-x-auto sm:bottom-32 sm:left-28 sm:max-w-sm sm:text-lg">
        {heard || bubble}
      </div>

      {/* Big microphone button */}
      <div className="fixed inset-x-0 bottom-4 z-20 flex flex-col items-center gap-2 pl-24 pr-3 sm:px-0">
        {typing ? (
          <form onSubmit={(e) => { e.preventDefault(); send(text); setText(""); }} className="flex w-full max-w-[30rem] gap-2 rounded-full bg-paper p-2 shadow-xl">
            <input autoFocus value={text} onChange={(e) => setText(e.target.value)} className="min-w-0 flex-1 rounded-full px-4 text-lg outline-none" placeholder="Napisz, co narysować…" />
            <button className="btn-primary" disabled={busy}>Wyślij</button>
          </form>
        ) : (
          <button
            onClick={listen}
            disabled={busy}
            aria-label={mood === "listening" ? "Skończ mówić" : "Naciśnij i mów"}
            className={`grid h-24 w-24 place-items-center rounded-full text-5xl text-white shadow-[0_8px_0_rgba(0,0,0,0.15)] transition active:scale-95 disabled:opacity-50 ${mood === "listening" ? "bg-berry" : "bg-orange"}`}
            style={mood === "listening" ? { animation: "fiku-pulse 1.2s ease-out infinite" } : undefined}
          >
            {mood === "listening" ? "■" : "🎙️"}
          </button>
        )}
        <button onClick={() => setTyping(!typing)} className="rounded-full bg-paper/80 px-3 py-1 text-sm font-bold text-muted">
          {typing ? (canListen ? "🎙️ Mów zamiast pisać" : "") : "⌨️ Wolę napisać"}
        </button>
      </div>
    </main>
  );
}
