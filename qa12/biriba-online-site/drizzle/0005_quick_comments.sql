CREATE TABLE quick_comments (
  room TEXT NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,
  sender TEXT NOT NULL,
  message TEXT NOT NULL,
  sent_at INTEGER NOT NULL,
  PRIMARY KEY (room, sender)
);
