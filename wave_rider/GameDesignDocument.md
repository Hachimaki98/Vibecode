Title: Wave Rider - Game Design Document (GDD) Version: 1.0 Date: February 9, 2026

1. Executive Summary Wave Rider is a web-based, 3D arcade racing game where players pilot personal watercraft (jet skis) through dynamic, wave-filled courses. Inspired by Wave Race 64, the core differentiator is the interaction between the vehicle and the water simulation—waves are not just visual; they are physical obstacles that affect speed, turning, and airtime.

    Platform: Web Browser (WebGL - Desktop/Mobile)

    Genre: Arcade Racing / Physics Simulation

    Target Audience: Retro gaming enthusiasts and casual arcade players.

    Control Scheme: Keyboard (WASD/Arrows), Touch (Mobile), Gamepad (Preferred).

2. Core Gameplay Loop The player races a jet ski across a 3-lap circuit. The goal is to finish first while navigating a technical "slalom" course marked by buoys.

    2.1 The Buoy System (Primary Mechanic)

        Red Buoys: Must be passed on the Right side.

        Yellow Buoys: Must be passed on the Left side.

        Mechanic:

            Successful Pass: Increases the player's "Turbo Meter" and maintains maximum top speed.

            Missed Buoy: The engine momentarily stutters (speed penalty), and the Turbo Meter resets to zero.

            5 Misses Limit: If a player misses 5 buoys in a single race, they are disqualified.

    2.2 Wave Physics & Handling (Secondary Mechanic)

        Choppy Water: Random small waves that reduce traction and cause the craft to bounce.

        Swells: Large, rolling waves. Riding up a swell slows the player; surfing down the face provides a speed boost.

        Weight Shifting:

            Lean Forward: Reduces bounce on choppy water but increases drag.

            Lean Backward: Increases top speed and jump height off waves but makes steering unstable.

3. Game Modes

    Championship Circuit: Race against 3-7 AI opponents. Progression unlocks higher difficulty tiers.

    Time Trial: Solo racing against the clock with "Ghost" data implementation.

    Stunt Mode: Scoring mode based on airtime and tricks performed off large waves.

4. Characters & Vehicles

    The Carver: High Acceleration, Low Top Speed, Tight Handling, High Grip.

    The Speedster: Low Acceleration, High Top Speed, Wide Handling, Low Grip.

    The All-Rounder: Medium stats across the board.

5. Track Design & Environments

    Sunny Shoals: Tropical island, calm water, wide turns.

    Twilight Harbor: Industrial sunset, choppy reflection waves, 90-degree turns.

    Stormy Cape: Open ocean, heavy rain, high swells, chaotic waves.

6. User Interface (HUD)

    Speedometer: Digital or dial readout.

    Turbo Meter: Bar fills with successful buoy passes; flashes when boosting.

    Position/Lap: Current place and lap count.

    Buoy Indicator: Floating arrow pointing to the next buoy.

7. Audio

    Engine: Dynamic pitch shifting based on RPM.

    Water: Splash sounds, hull hiss.

    Announcer: Enthusiastic voice for "Maximum Power!" or "Miss!".