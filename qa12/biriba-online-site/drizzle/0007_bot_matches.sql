-- Games against the computer: a ticket opened at the start, paid once at the end.
CREATE TABLE bot_matches (profile TEXT NOT NULL, match TEXT NOT NULL, level TEXT NOT NULL, started_at INTEGER NOT NULL, claimed_at INTEGER, day TEXT, xp INTEGER NOT NULL DEFAULT 0, gold INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(profile, match)) WITHOUT ROWID;
CREATE INDEX bot_matches_day ON bot_matches(profile, day);
CREATE INDEX bot_matches_started ON bot_matches(profile, started_at);
