import type { CarSpec } from '../../data/cars';
import type { EffectiveStats } from '../../data/upgrades';
import type { CarRig } from '../vehicles/CarMeshBuilder';
import { getTerrainHeight } from '../world/IndianTerrain';
import { ROAD_DECK_OFFSET, type RoadNetwork } from '../world/RoadNetwork';

export interface VehicleInputState {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1 (left) .. +1 (right)
  handbrake: boolean;
  nitro: boolean;
}

export class VehiclePhysics {
  public x = 0;
  public y = 6;
  public z = -180;
  public heading = Math.PI; // Facing -Z (towards Himalayas initially) or updated on spawn
  public vx = 0;
  public vz = 0;
  public speedMs = 0;
  public speedKmh = 0;
  public gear = 1;
  public rpm = 0.14;
  public nitro = 1.0; // 0..1
  public drifting = false;
  public driftAngle = 0;
  public driftCombo = 0;
  public offroad = false;
  public spikeSlowTimer = 0;
  public steerVisual = 0;
  public wheelSpin = 0;
  public pitch = 0;
  public roll = 0;
  public justShifted = false;
  public backfireTriggered = false;
  public impactStrength = 0;

  public spawn(x: number, y: number, z: number, heading: number): void {
    this.x = x;
    this.y = y;
    this.z = z;
    this.heading = heading;
    this.vx = 0;
    this.vz = 0;
    this.speedMs = 0;
    this.speedKmh = 0;
    this.gear = 1;
    this.rpm = 0.14;
    this.drifting = false;
    this.driftCombo = 0;
    this.spikeSlowTimer = 0;
    this.pitch = 0;
    this.roll = 0;
  }

  public step(
    dt: number,
    input: VehicleInputState,
    car: CarSpec,
    stats: EffectiveStats,
    weatherGripMult: number,
    roads: RoadNetwork,
    rig: CarRig | null
  ): { driftPointsEarned: number } {
    this.justShifted = false;
    this.backfireTriggered = false;
    this.impactStrength = 0;

    if (this.spikeSlowTimer > 0) this.spikeSlowTimer = Math.max(0, this.spikeSlowTimer - dt);

    const fwdX = Math.sin(this.heading);
    const fwdZ = Math.cos(this.heading);
    const rightX = Math.cos(this.heading);
    const rightZ = -Math.sin(this.heading);

    // Decompose current velocity into local forward & lateral speed
    let fwdSpeed = this.vx * fwdX + this.vz * fwdZ;
    let latSpeed = this.vx * rightX + this.vz * rightZ;

    // Road / off-road detection
    const roadHit = roads.nearestRoadPoint(this.x, this.z, 26);
    const onRoad = !!roadHit && roadHit.dist <= roadHit.halfWidth + 2.2;
    this.offroad = !onRoad;

    // Effective grip with Weather + All-Weather Tires mitigation + Off-road SUV bonus
    const recoveredWeatherGrip = Math.min(1.0, weatherGripMult + stats.weatherGripBonus);
    const surfaceGrip = onRoad ? 1.0 : 0.72 + car.offroadBonus * 0.45;
    const totalGrip = stats.grip * recoveredWeatherGrip * surfaceGrip;

    // Top speed cap (respecting spike strip penalty & offroad retention)
    const spikeMult = this.spikeSlowTimer > 0 ? 0.48 : 1.0;
    const offroadSpeedMult = onRoad ? 1.0 : 0.72 + car.offroadBonus * 0.42;
    const nitroActive = input.nitro && this.nitro > 0.02 && input.throttle > 0.1;
    const maxSpeedMs = (stats.topSpeedKmh / 3.6) * offroadSpeedMult * spikeMult * (nitroActive ? stats.nitroPower * 0.94 : 1.0);

    // Nitro tank drain / passive recharge
    if (nitroActive) {
      this.nitro = Math.max(0, this.nitro - dt / stats.nitroDuration);
    } else {
      const speedRecharge = this.speedKmh > 120 ? 0.025 : 0.01;
      this.nitro = Math.min(1, this.nitro + dt * speedRecharge);
    }

    // Acceleration calibrated from car's 0-100 time
    const baseAccel = Math.max(4.5, (100 / 3.6) / Math.max(1.4, stats.accel0to100));
    const accelBoost = nitroActive ? stats.nitroPower : 1.0;
    const dtMult = car.drivetrain === 'AWD' ? 1.08 : car.drivetrain === 'RWD' ? 1.02 : 0.96;

    let longForce = 0;
    if (input.throttle > 0) {
      // Smooth torque taper near top speed
      const ratio = Math.max(0, fwdSpeed / Math.max(10, maxSpeedMs));
      const curve = Math.max(0.18, 1.0 - ratio * ratio * 0.72);
      longForce += input.throttle * baseAccel * accelBoost * dtMult * curve;
    }

    if (input.brake > 0) {
      if (fwdSpeed > 1.5) {
        longForce -= input.brake * 24 * stats.braking * recoveredWeatherGrip;
      } else {
        // Reverse gear
        longForce -= input.brake * 12;
      }
    }

    // Aerodynamic drag + rolling resistance
    const drag = 0.0028 * fwdSpeed * Math.abs(fwdSpeed) + (onRoad ? 0.45 : 1.45) * fwdSpeed * 0.08;
    fwdSpeed += (longForce - drag) * dt;
    fwdSpeed = Math.max(-18, Math.min(maxSpeedMs, fwdSpeed));

    // Steering response scaled by speed (crisp on mobile touch!)
    this.steerVisual += (input.steer - this.steerVisual) * Math.min(1, dt * 11);
    const speedFactor = Math.min(1, Math.abs(fwdSpeed) / 7.5);
    const highSpeedTame = 1.0 / (1.0 + Math.abs(fwdSpeed) * 0.015);
    const reverseSign = fwdSpeed >= -0.5 ? 1 : -1;

    // Controlled drift state
    const wantsDrift =
      (input.handbrake || (Math.abs(input.steer) > 0.7 && input.brake > 0.2)) &&
      Math.abs(fwdSpeed) > 12;
    const slipRatio = Math.abs(latSpeed) / Math.max(6, Math.abs(fwdSpeed));
    this.drifting = (wantsDrift || slipRatio > 0.24) && Math.abs(fwdSpeed) > 10;

    const driftSteerBonus = this.drifting ? 1.28 + car.driftBias * 0.35 : 1.0;
    const yawRate = -this.steerVisual * 2.55 * speedFactor * highSpeedTame * driftSteerBonus * reverseSign;
    this.heading += yawRate * dt;

    // Apply lateral grip (looser while drifting so players hold heroic angles!)
    const lateralKill = this.drifting ? 2.4 + totalGrip * 1.1 : 6.8 * totalGrip;
    latSpeed -= latSpeed * Math.min(1, lateralKill * dt);
    if (this.drifting && input.handbrake) {
      // Gentle speed-bleed + kick rear out slightly
      latSpeed += this.steerVisual * fwdSpeed * 0.065 * dt * (1 + car.driftBias);
      fwdSpeed *= 1 - dt * 0.14;
    }

    // Recombine world velocity
    const nfx = Math.sin(this.heading);
    const nfz = Math.cos(this.heading);
    const nrx = Math.cos(this.heading);
    const nrz = -Math.sin(this.heading);
    this.vx = nfx * fwdSpeed + nrx * latSpeed;
    this.vz = nfz * fwdSpeed + nrz * latSpeed;

    // Advance position
    this.x += this.vx * dt;
    this.z += this.vz * dt;

    // Soft world boundary containment
    const maxCoord = 1890;
    if (Math.abs(this.x) > maxCoord) {
      this.x = Math.sign(this.x) * maxCoord;
      this.vx *= -0.3;
      this.impactStrength = Math.max(this.impactStrength, 0.5);
    }
    if (Math.abs(this.z) > 1760 || this.z < -1890) {
      this.z = Math.max(-1890, Math.min(1760, this.z));
      this.vz *= -0.3;
      this.impactStrength = Math.max(this.impactStrength, 0.5);
    }

    // Smooth road-to-offroad height snapping (aligned cleanly with +0.65m road deck!)
    const targetY =
      onRoad && roadHit
        ? roadHit.roadY + ROAD_DECK_OFFSET + 0.02
        : Math.max(0.5, getTerrainHeight(this.x, this.z));
    this.y += (targetY - this.y) * Math.min(1, dt * 18);

    // Speed & Gearbox / RPM simulation
    this.speedMs = Math.hypot(this.vx, this.vz);
    this.speedKmh = this.speedMs * 3.6;

    const prevGear = this.gear;
    if (fwdSpeed < -0.8) {
      this.gear = -1;
      this.rpm = Math.min(1, Math.abs(fwdSpeed) / 18);
    } else {
      const speedNorm = Math.max(0, Math.min(1, fwdSpeed / Math.max(15, (stats.topSpeedKmh / 3.6))));
      const nextGear = Math.min(car.gears, Math.max(1, Math.floor(speedNorm * car.gears) + 1));
      this.gear = nextGear;
      const gStart = (nextGear - 1) / car.gears;
      const gSpan = 1 / car.gears;
      const rawRpm = (speedNorm - gStart) / gSpan;
      this.rpm = Math.max(0.14, Math.min(1.0, rawRpm * 0.86 + 0.14));
      if (this.gear > prevGear && input.throttle > 0.2) {
        this.justShifted = true;
        this.backfireTriggered = true;
      }
    }

    // Drift combo + NOS recharge!
    let driftPointsEarned = 0;
    this.driftAngle = Math.atan2(latSpeed, Math.max(1, Math.abs(fwdSpeed)));
    if (this.drifting && this.speedKmh > 40) {
      const add = this.speedKmh * Math.min(1.4, Math.abs(this.driftAngle) * 2.2) * dt * 18;
      this.driftCombo += add;
      this.nitro = Math.min(1, this.nitro + dt * 0.085);
    } else if (this.driftCombo > 120) {
      driftPointsEarned = Math.round(this.driftCombo);
      this.driftCombo = 0;
    } else if (!this.drifting && this.driftCombo > 0) {
      this.driftCombo = Math.max(0, this.driftCombo - dt * 160);
    }

    // Visual chassis body dynamics (pitch & roll)
    const targetPitch = (input.brake * 0.045) - (input.throttle * (nitroActive ? 0.055 : 0.025));
    const targetRoll = -this.steerVisual * Math.min(1, this.speedKmh / 90) * (car.visual.archetype.includes('suv') ? 0.08 : 0.045);
    this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 8);
    this.roll += (targetRoll - this.roll) * Math.min(1, dt * 8);
    this.wheelSpin += (fwdSpeed / Math.max(0.25, car.visual.wheelRadius)) * dt;

    // Apply transforms directly to CarRig
    if (rig) {
      rig.root.position.set(this.x, this.y, this.z);
      rig.root.rotation.set(0, this.heading, 0);
      rig.chassisGroup.rotation.set(this.pitch, 0, this.roll);
      rig.wheels[0].rotation.y = -this.steerVisual * 0.45;
      rig.wheels[1].rotation.y = -this.steerVisual * 0.45;
      for (let i = 0; i < 4; i++) {
        rig.wheelMeshes[i].rotation.x = this.wheelSpin;
      }
      rig.brakeLightMat.emissiveIntensity = input.brake > 0.1 || input.handbrake ? 3.2 : 0.85;
      for (const fl of rig.nitroFlames) {
        fl.visible = nitroActive || this.backfireTriggered;
        if (fl.visible) {
          const s = nitroActive ? 0.85 + Math.random() * 0.65 : 0.55;
          fl.scale.set(1, s, 1);
        }
      }
    }

    return { driftPointsEarned };
  }
}
