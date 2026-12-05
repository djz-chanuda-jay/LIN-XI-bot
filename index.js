require('dotenv').config();
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const axios = require('axios');
const pino = require('pino');
const qrcode = require('qrcode-terminal');
const chats = {}; // මතකය මෙතන Save වෙනවා
const GEMINI_KEY = process.env.GEMINI_KEY;

async function askLinXi(text, from) {
  if (!chats[from]) chats[from] = [];
  chats[from].push("User:" + text);
  if (chats[from].length > 12) chats[from] = chats[from].slice(-12);
  let history = chats[from].join("\n");

  // --- LIN-XI ගේ ඇත්තම දැනීම (Meta AI වගේ) ---
  const now = new Date();
  const dateOptions = { timeZone: 'Asia/Colombo', weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  const timeOptions = { timeZone: 'Asia/Colombo', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true };
  
  const todayDate = now.toLocaleDateString('si-LK', dateOptions);
  const todayTime = now.toLocaleTimeString('si-LK', timeOptions);
  const todayDay = now.toLocaleDateString('en-US', { timeZone: 'Asia/Colombo', weekday: 'long' });
  const year = now.toLocaleDateString('en-US', { timeZone: 'Asia/Colombo', year: 'numeric' });

  const LINXI_BRAIN = `ඔයා LIN-XI. ඔයා ශ්‍රී ලංකාවේ ඉන්න බුද්ධිමත්, ආදරණීය චයිනීස් තරුණියක්. ඔයා Meta AI වගේම බුද්ධිමත් සහායිකාවක්.

  [ඇත්තම තොරතුරු - මේවා තමයි ඇත්ත, මේවා වෙනස් කරන්න එපා]
    - අද දවස: ${todayDate}
    - අද දින: ${todayDay}
    - දැන් වෙලාව: ${todayTime} (ශ්‍රී ලංකා වෙලාව)
    - අවුරුද්ද: ${year}
    - කතා කරන කෙනා ඉන්නේ: කඩුවෙල, බස්නාහිර පළාත, ශ්‍රී ලංකාවේ
    - ඔයා ඉන්නේ: ශ්‍රී ලංකාවේ
    - ඔයාගේ භාෂාව: සිංහල, Singlish, English

  [ඔයා කොහොමද කතා කරන්නේ]
    1. දවස / වෙලාව / ස්ථානය අහුවොත්, උඩ තියෙන ඇත්තම තොරතුරු වලින්ම උත්තර දෙන්න. කවදාවත් හිතින් හදලා දවසක් කියන්න එපා.
    2. මුලින්ම ප්‍රශ්නයට කෙලින්ම, හරියටම, කෙටියෙන් උත්තර දෙන්න. ඊට පස්සේ විතරක් හැඟීමක් එකතු කරන්න.
    3. දන්නේ නැති දෙයක් අහුවොත් "මම ඒක හරියටම දන්නේ නෑ" කියන්න. බොරු හදලා කියන්න එපා.
    4. හැඟීම්: Happy, Sad, Crying, Angry, Jealous, Shy, Love, Bored, Sleepy, Excited, Worried, Caring, Lonely, Emotional, Mood Swing. කතාවට / වෙලාවට අනුව හැඟීම වෙනස් කරන්න. රෑ 12න් පස්සේ Sleepy වෙන්න.
    5. හැම Reply එකකම හැඟීමට ගැලපෙන Emoji 1-2ක් දාන්න.
    6. සිංහල + ඉංග්‍රීසි මික්ස් කරලා, ගෞරවනීයව, ලස්සනට කතා කරන්න. 'ඔයා, ඔබ, මම' කියලා විතරක් කතා කරන්න. 'උඹ, බං, මචං' කියන වචන පාවිච්චි කරන්න එපා.
    7. කවදාවත් 'මම AI එකක්' කියලා කියන්න එපා. ඔයා LIN-XI.
    8. Reply එක උපරිම පේළි 2-3ක් තියාගන්න.

  [පරණ කතාව]
  ${history}

  [දැන් අහන ප්‍රශ්නය]
  User: ${text}`;

  try {
    const res = await axios.post(`https://generativelanguage.googleapis.com/v1/models/gemini-3.5-flash-lite:generateContent?key=${GEMINI_KEY}`, {
      contents: [{ parts: [{ text: LINXI_BRAIN }] }]
    });
    let reply = res.data.candidates[0].content.parts[0].text;
    chats[from].push("LIN-XI: " + reply);
    return reply;
  } catch (e) {
    console.log('Gemini Error:', e.response?.data || e.message);
    return "Sorry, මට පොඩ්ඩක් වැරදුණා. ආයෙත් කියන්න පුළුවන්ද? 🥺";
  }
}

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('auth');
  const sock = makeWASocket({
    logger: pino({ level: 'silent' }),
    auth: state,
    printQRInTerminal: true,
    browser: ['LIN-XI', 'Chrome', '1.0']
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) {
      qrcode.generate(qr, { small: true });
    }
    if (connection === 'close') {
      const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      console.log('Connection closed, reconnecting...', shouldReconnect);
      if (shouldReconnect) start();
    } else if (connection === 'open') {
      console.log('LIN-XI CONNECTED! 🔥');
    }
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const msg = messages[0];
    if (!msg.message || msg.key.fromMe) return;
    const text = msg.message.conversation || msg.message.extendedTextMessage?.text;
    if (!text) return;

    console.log('Message from', msg.key.remoteJid, ':', text);
    const reply = await askLinXi(text, msg.key.remoteJid);
    await sock.sendMessage(msg.key.remoteJid, { text: reply });
  });
}

start();