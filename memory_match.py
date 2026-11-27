"""
Memory Match Game (Python + Tkinter)

Find all the matching pairs of cards. Improves memory and concentration.
Run with:  python memory_match.py
"""

import json
import os
import random
import tkinter as tk
from tkinter import messagebox, ttk

# ---------- Settings ----------
EMOJIS = ["🍎", "🐶", "🚗", "⭐", "🎈", "🐱", "🍕", "⚽", "🌸", "🎵", "🚀", "🍩"]

# level name -> (number of pairs, columns in the grid)
LEVELS = {
    "Easy": (6, 4),
    "Medium": (8, 4),
    "Hard": (12, 6),
}

BEST_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "best_scores.json")

CARD_FONT = ("Segoe UI Emoji", 22)
HIDDEN_COLOR = "#764ba2"
SHOWN_COLOR = "#f4f1fb"
MATCHED_COLOR = "#d9f7e4"
FLIP_BACK_DELAY_MS = 800


class MemoryGame:
    def __init__(self, root):
        self.root = root
        self.root.title("Memory Match Game")
        self.root.resizable(False, False)

        # Game state
        self.symbols = []
        self.buttons = []
        self.done = set()        # indexes of matched cards
        self.first = None        # index of first flipped card
        self.second = None       # index of second flipped card
        self.lock = False        # blocks clicks while two cards are being checked
        self.moves = 0
        self.seconds = 0
        self.total_pairs = 0
        self.matched_pairs = 0
        self.timer_job = None
        self.flip_job = None
        self.timer_running = False

        self.best_scores = self.load_best_scores()
        self.build_ui()
        self.start_game()

    # ---------- UI ----------
    def build_ui(self):
        top = tk.Frame(self.root, padx=10, pady=10)
        top.pack()

        tk.Label(top, text="🧠 Memory Match", font=("Segoe UI", 20, "bold")).grid(
            row=0, column=0, columnspan=4, pady=(0, 8)
        )

        tk.Label(top, text="Level:").grid(row=1, column=0, sticky="e")
        self.level_var = tk.StringVar(value="Medium")
        level_box = ttk.Combobox(
            top, textvariable=self.level_var, values=list(LEVELS.keys()),
            state="readonly", width=8,
        )
        level_box.grid(row=1, column=1, padx=6)
        level_box.bind("<<ComboboxSelected>>", self.start_game)

        tk.Button(top, text="Restart", command=self.start_game).grid(row=1, column=2, padx=6)

        stats = tk.Frame(self.root)
        stats.pack(pady=(0, 6))
        self.moves_label = tk.Label(stats, text="Moves: 0", font=("Segoe UI", 12, "bold"))
        self.moves_label.grid(row=0, column=0, padx=12)
        self.time_label = tk.Label(stats, text="Time: 0s", font=("Segoe UI", 12, "bold"))
        self.time_label.grid(row=0, column=1, padx=12)
        self.best_label = tk.Label(stats, text="Best: -", font=("Segoe UI", 12, "bold"))
        self.best_label.grid(row=0, column=2, padx=12)

        self.board = tk.Frame(self.root, padx=10, pady=10)
        self.board.pack()

    # ---------- Best score file ----------
    def load_best_scores(self):
        try:
            with open(BEST_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
        except (OSError, ValueError):
            return {}

    def save_best_scores(self):
        try:
            with open(BEST_FILE, "w", encoding="utf-8") as f:
                json.dump(self.best_scores, f)
        except OSError:
            pass  # not being able to save is not a big problem

    def show_best(self):
        best = self.best_scores.get(self.level_var.get())
        self.best_label.config(text="Best: " + (str(best) + " moves" if best else "-"))

    # ---------- Timer ----------
    def start_timer(self):
        if self.timer_running:
            return
        self.timer_running = True
        self.timer_job = self.root.after(1000, self.tick)

    def tick(self):
        if not self.timer_running:
            return
        self.seconds += 1
        self.time_label.config(text="Time: %ds" % self.seconds)
        self.timer_job = self.root.after(1000, self.tick)

    def stop_timer(self):
        self.timer_running = False
        if self.timer_job:
            self.root.after_cancel(self.timer_job)
            self.timer_job = None

    # ---------- Game setup ----------
    def start_game(self, event=None):
        self.stop_timer()
        if self.flip_job:
            self.root.after_cancel(self.flip_job)
            self.flip_job = None

        pairs, cols = LEVELS[self.level_var.get()]
        self.total_pairs = pairs
        self.matched_pairs = 0
        self.moves = 0
        self.seconds = 0
        self.first = None
        self.second = None
        self.lock = False
        self.done = set()

        self.moves_label.config(text="Moves: 0")
        self.time_label.config(text="Time: 0s")
        self.show_best()

        for widget in self.board.winfo_children():
            widget.destroy()

        symbols = EMOJIS[:pairs] * 2
        random.shuffle(symbols)  # shuffles the deck in place
        self.symbols = symbols
        self.buttons = []

        for i in range(len(symbols)):
            btn = tk.Button(
                self.board, text="?", width=4, height=2, font=CARD_FONT,
                bg=HIDDEN_COLOR, fg="white", activebackground=HIDDEN_COLOR,
                command=lambda idx=i: self.flip(idx),
            )
            btn.grid(row=i // cols, column=i % cols, padx=4, pady=4)
            self.buttons.append(btn)

    # ---------- Game logic ----------
    def flip(self, index):
        if self.lock or index == self.first or index in self.done:
            return

        self.start_timer()
        self.buttons[index].config(text=self.symbols[index], bg=SHOWN_COLOR, fg="black")

        if self.first is None:
            self.first = index
            return

        self.second = index
        self.moves += 1
        self.moves_label.config(text="Moves: %d" % self.moves)
        self.check_match()

    def check_match(self):
        self.lock = True
        a, b = self.first, self.second

        if self.symbols[a] == self.symbols[b]:
            for i in (a, b):
                self.done.add(i)
                self.buttons[i].config(bg=MATCHED_COLOR, state="disabled", disabledforeground="black")
            self.matched_pairs += 1
            self.reset_turn()
            if self.matched_pairs == self.total_pairs:
                self.end_game()
        else:
            self.flip_job = self.root.after(FLIP_BACK_DELAY_MS, self.flip_back, a, b)

    def flip_back(self, a, b):
        self.flip_job = None
        for i in (a, b):
            self.buttons[i].config(text="?", bg=HIDDEN_COLOR, fg="white")
        self.reset_turn()

    def reset_turn(self):
        self.first = None
        self.second = None
        self.lock = False

    def end_game(self):
        self.stop_timer()
        level = self.level_var.get()
        message = "You finished in %d moves and %d seconds." % (self.moves, self.seconds)

        best = self.best_scores.get(level)
        if best is None or self.moves < best:
            self.best_scores[level] = self.moves
            self.save_best_scores()
            self.show_best()
            message += "\n\nNew best score!"

        messagebox.showinfo("You won!", message)


def main():
    root = tk.Tk()
    MemoryGame(root)
    root.mainloop()


if __name__ == "__main__":
    main()
