# 3D Plinko Pyramid

A 3D variation of the classic Plinko game, featuring a pyramid structure instead of a flat triangle. Built with Three.js and Cannon-es.

## Features

- **3D Physics**: Realistic ball movement and collisions using `cannon-es`.
- **Pyramid Layout**: A 3D lattice structure that widens towards the bottom.
- **Dynamic Multipliers**:
  - **Center**: 0.2x (Low risk, low reward)
  - **Edges**: Up to 1000x (High risk, high reward)
  - **EV**: ~0.99
- **Visuals**: Heatmap floor indicating multiplier zones.

## Getting Started

### Prerequisites

- Node.js (v14 or higher)
- npm

### Installation

1. Clone the repository (if applicable) or navigate to the project directory.
2. Install dependencies:

```bash
npm install
```

### Running the Game

Start the development server:

```bash
npm run dev
```

Open your browser and navigate to the URL shown in the terminal (usually `http://localhost:5173`).

## How to Play

1. **Set Bet**: Enter your wager amount in the "Bet Amount" field.
2. **Drop Ball**: Click the "DROP BALL" button.
3. **Watch**: The ball will bounce down the pyramid.
4. **Win**: Your payout depends on where the ball lands on the floor relative to the center.

## Technologies

- [Vite](https://vitejs.dev/) - Build tool
- [Three.js](https://threejs.org/) - 3D Rendering
- [Cannon-es](https://github.com/pmndrs/cannon-es) - Physics engine
