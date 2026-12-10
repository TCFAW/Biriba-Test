CREATE TABLE daily_win_rewards (profile TEXT NOT NULL, day TEXT NOT NULL, match TEXT NOT NULL, gold INTEGER NOT NULL, PRIMARY KEY (profile,day), UNIQUE (profile,match));
