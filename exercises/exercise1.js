/* 
	Exercise 1 Description: Follow movements and line up items.
*/

let debugMode = false;

const settings = JSON.parse(localStorage.getItem("settings") || "{}");
const audioOn = settings.audioToggle ?? true;
const audioVolume = Number(settings.volume || "100")/100;

let instructionStepPlayed = 1;
let instructionStepClosed = null;

const audios = {
	drawing_a_line: new Audio("../assets/audio/drawing_a_line.mp3"),
	drawSuccess: new Audio("../assets/audio/draw_success.mp3"),
	win: new Audio("../assets/audio/win.mp3"),
	dun: new Audio("../assets/audio/dun.mp3"),
	sus: new Audio("../assets/audio/sus.mp3"),
};

for (const [_key, value] of Object.entries(audios)) {
	value.volume = audioVolume;
}

function playOnce(audio) {
	if (audioOn) {
		audio.loop = false;
		// if (audio.paused) {
		audio.currentTime = 0;
		audio.play();
	}
	// }
}

function playLoop(audio) {
	if (audioOn) {
		audio.currentTime = 0;
		audio.loop = true;
		audio.play();
	}
}

function stopAudio(audio) {
	if (!audio.paused) audio.pause();
}


// the diameter within which the user can continue drawing if they accidentally lift their mouse (and the line will trail from last drawn point)
const drawingToleranceR = 40;

let currentOutlineTarget = null;

const gameWidth = document.body.offsetWidth;
const gameHeight = document.body.offsetHeight;

let targetPoints;

function setup() {
	const canvas = createCanvas(gameWidth, gameHeight);
	canvas.style("background-color", "rgb(220, 220, 220)");

	// background(220);

	currentOutlineTarget = {
		type: "circle",
		diameter: 250,
		x: gameWidth/2,
		y: gameHeight/2,
		accuracy: null, // drawing accuracy
		targetHole: null,
		userPoints: [],
		userPointsResampled: [],
		userCenterX: null,
		userCenterY: null,
		userCanDrop: false,
		dropAccuracy: 0,
		almostClosedAt: null,
		closedAt: null,
		offsetX: 0,
		offsetY: 0,
		dragInfo: {
			startX: null,
			startY: null,
			offsetX: 0,
			offsetY: 0
		},
		gameEnded: false,
		gameEndedAt: null,
	};

	// drawing = false;
	// TODO: figure out why user can draw immediately after clicking for new game

	targetPoints = shapeToVector(pointCount);
}

// let targetPoints;

// TODO: remove highlighting as soon as game ends. no animation.

const pointCount = 30;

// TODO: fix bug where you can draw essentially nothing
// TODO: make points in other circle based on points in his circle

// if (debugMode) {
// 	setTimeout(() => {
// 		targetPoints = shapeToVector(pointCount);
// 	}, 100);
// }

function draw() {
	// background(220);

	clear();

	// text(String(currentOutlineTarget.dragInfo.startX), 50, 100);
	// text(String(currentOutlineTarget.dragInfo.startY), 50, 150);
	// text(String(overallOffsetX), 50, 200);

	if (currentOutlineTarget) {
		if (currentOutlineTarget.targetHole) {
			drawHole();
		}
		const targetShapeAlpha = (
			currentOutlineTarget.closedAt ?
			Math.max(1-((Date.now()-currentOutlineTarget.closedAt)/50)) :
			1
		);
		if (targetShapeAlpha > 0) drawTargetShape(targetShapeAlpha);
		drawUserOutline();
		if (currentOutlineTarget.gameEnded) {
			const {
				accuracy: drawAccuracy,
				dropAccuracy: dragAccuracy
			} = currentOutlineTarget;

			const drawAccuracyFormatted = Math.round(drawAccuracy*100*100)/100+"%";
			const dragAccuracyFormatted = Math.round(dragAccuracy*100*100)/100+"%";
			
			push();
			// noStroke();
			stroke(0, 0, 0, 127);
			strokeWeight(2);
			fill(255, 255, 255, 200);
			const gameResultsWidth = 600;
			const gameResultsHeight = 300;
			const gameResultsX = gameWidth/2-600/2;
			const gameResultsY = gameHeight/2-250/2;
			rect(gameResultsX, gameResultsY, gameResultsWidth, gameResultsHeight, 10);
			noStroke();

			textAlign(LEFT, TOP);
			textSize(40);
			fill(0);
			textStyle(BOLD);
			text(`Game Results`, gameResultsX+20, gameResultsY+20);
			textStyle(NORMAL);
			text(`Drawing Accuracy: ${drawAccuracyFormatted}`, gameResultsX+20, gameResultsY+80);
			text(`Drag Accuracy: ${dragAccuracyFormatted}`, gameResultsX+20, gameResultsY+130);
			textStyle(ITALIC);
			text(`Good job!`, gameResultsX+20, gameResultsY+190);
			text(`Press anywhere to play again.`, gameResultsX+20, gameResultsY+240);

			pop();
		}
	}

	if (instructionStepPlayed !== instructionStepClosed) {
		let instructionText;
		
		if (instructionStepPlayed == 1) {
			instructionText = `Welcome to Shape Drawing! To begin, outline the shape displayed on the screen. You can use your mouse or even a touchscreen!`;
		} else if (instructionStepPlayed === 2) {
			instructionText = `Great job! Now, drag your newly-drawn shape into the container displayed on-screen.`
		} else if (instructionStepPlayed === 3) {
			instructionText = `You've got the hang of it! Repeat the same steps for each new level, and have fun!`;
		}

		push();
		// noStroke();
		stroke(0, 0, 0, 127);
		strokeWeight(2);
		fill(255, 255, 255, 200);
		const gameResultsWidth = 600;
		const gameResultsHeight = 270;
		const gameResultsX = gameWidth/2-600/2;
		const gameResultsY = gameHeight/2-250/2;
		rect(gameResultsX, gameResultsY, gameResultsWidth, gameResultsHeight, 10);
		noStroke();

		textAlign(LEFT, TOP);
		textSize(30);
		fill(0);
		textStyle(BOLD);
		text(`Instructions`, gameResultsX+20, gameResultsY+20);
		textStyle(NORMAL);
		text(instructionText, gameResultsX+20, gameResultsY+65, gameResultsWidth-40);
		textStyle(ITALIC);
		text(`Press anywhere to close.`, gameResultsX+20, gameResultsY+220);

		pop();
	}

	if (debugMode) {
		push();
		drawPoints(targetPoints, "orange");
		if (currentOutlineTarget.userPointsResampled)
			drawPoints(currentOutlineTarget.userPointsResampled, "purple");
		textSize(40);
		if (currentOutlineTarget.accuracy !== null)
			text(`${currentOutlineTarget.accuracy.toFixed(2)}%`, 100, 100);
		pop();
	}
}

let drawing = false;

function mousePressed() {
	handlePointerDown();
}

function touchStarted() {
	handlePointerDown();
}

function mouseDragged() {
	handlePointerDrag();
}

function mouseReleased() {
	handlePointerUp();
}

function touchEnded() {
	handlePointerUp();
}

function getLastDrawnPoint() {
	if (!currentOutlineTarget) return null;
	const userPoints = currentOutlineTarget.userPoints;
	if (userPoints.length >= 1)
		return userPoints[userPoints.length-1];
	else
		return null;
}

function handlePointerDown() {
	console.log("mouse pressed");

	if (instructionStepPlayed !== instructionStepClosed) {
		instructionStepClosed = instructionStepPlayed;
	} else if (currentOutlineTarget.gameEnded) {
		playOnce(audios.dun);

		currentOutlineTarget = {
			type: ["rectangle","circle"][random([0, 1])],
			//diameter/size is determined below based on type
			x: gameWidth/2,
			y: gameHeight/2,
			accuracy: null, // drawing accuracy
			targetHole: null,
			userPoints: [],
			userPointsResampled: [],
			userCenterX: null,
			userCenterY: null,
			userCanDrop: false,
			dropAccuracy: 0,
			almostClosedAt: null,
			closedAt: null,
			offsetX: 0,
			offsetY: 0,
			dragInfo: {
				startX: null,
				startY: null,
				offsetX: 0,
				offsetY: 0
			},
			gameEnded: false,
			gameEndedAt: null,
		};

		if (instructionStepPlayed < 3) {
			setTimeout(() => {
				instructionStepPlayed = 3;
				if (currentOutlineTarget.userPoints.length >= 1)
					instructionStepClosed = 3;
			}, 6000);
		}

		if (currentOutlineTarget.type === "rectangle") {
			currentOutlineTarget.width = random(200, 400);
			currentOutlineTarget.height = random(200, 400);
		} else if (currentOutlineTarget.type === "circle") {
			currentOutlineTarget.diameter = random(200, 300);
		}

		targetPoints = shapeToVector(pointCount);
	} else if (currentOutlineTarget.closedAt) {
		const collisionPolyVectors = [
			...currentOutlineTarget.userPoints.map(point =>
				createVector(
					point.x+currentOutlineTarget.offsetX,
					point.y+currentOutlineTarget.offsetY
				)
			)
		];

		if (collidePointPoly(mouseX, mouseY, collisionPolyVectors)) {
			console.log("set, closed");
			currentOutlineTarget.dragInfo.startX = mouseX;
			currentOutlineTarget.dragInfo.startY = mouseY;
		}
		// console.log(currentOutlineTarget);
	} else {
		// if (currentOutlineTarget) drawing = true;

		const lastDrawingPoint = getLastDrawnPoint();
		const userDidStartDrawing = !!lastDrawingPoint;
		
		if (
			userDidStartDrawing &&
			dist(
				lastDrawingPoint.x,
				lastDrawingPoint.y,
				mouseX,
				mouseY
			) > drawingToleranceR
		) {
			drawing = false;
		} else {
			drawing = true;
			playLoop(audios.drawing_a_line);
		}
	}
}

function handlePointerDrag() {
	if (currentOutlineTarget.gameEnded) return;

	if (
		currentOutlineTarget.closedAt &&
		currentOutlineTarget.dragInfo.startX !== null &&
		currentOutlineTarget.dragInfo.startY !== null
	) {
		currentOutlineTarget.dragInfo.offsetX = mouseX - currentOutlineTarget.dragInfo.startX;
		currentOutlineTarget.dragInfo.offsetY = mouseY - currentOutlineTarget.dragInfo.startY;
		const currentX = (
			currentOutlineTarget.userCenterX +
			currentOutlineTarget.offsetX +
			currentOutlineTarget.dragInfo.offsetX
		);
		const currentY = (
			currentOutlineTarget.userCenterY +
			currentOutlineTarget.offsetY +
			currentOutlineTarget.dragInfo.offsetY
		);
		const dropDistance = dist(
			currentX,
			currentY,
			currentOutlineTarget.targetHole.x,
			currentOutlineTarget.targetHole.y
		);
		currentOutlineTarget.userCanDrop = dropDistance < 100;
		currentOutlineTarget.dropAccuracy = 1 - dropDistance / 100;
	} else if (!currentOutlineTarget.closedAt && drawing) {
		// const lastDrawnPoint = getLastDrawnPoint();
		// if (lastDrawnPoint) line(lastDrawnPoint.x, lastDrawnPoint.y, mouseX, mouseY);
		currentOutlineTarget.userPoints.push({ x: mouseX, y: mouseY });
	
		const firstPoint = currentOutlineTarget.userPoints[0];
		
		const distance = dist(
			firstPoint.x,
			firstPoint.y,
			mouseX,
			mouseY
		);

		if (
			distance <= drawingToleranceR*0.8 &&
			!currentOutlineTarget.almostClosedAt &&
			currentOutlineTarget.userPoints.length > 50
		) {
			currentOutlineTarget.almostClosedAt = Date.now();
		} else if (distance > (drawingToleranceR)) {
			currentOutlineTarget.almostClosedAt = null;
		}
	}
}

function handlePointerUp() {
	console.log("mouse released");

	stopAudio(audios.drawing_a_line);

	if (
		currentOutlineTarget.dragInfo.startX !== null ||
		currentOutlineTarget.dragInfo.startY !== null
	) {
		currentOutlineTarget.offsetX += currentOutlineTarget.dragInfo.offsetX;
		currentOutlineTarget.offsetY += currentOutlineTarget.dragInfo.offsetY;
		currentOutlineTarget.dragInfo.startX = null;
		currentOutlineTarget.dragInfo.startY = null;
		currentOutlineTarget.dragInfo.offsetX = null;
		currentOutlineTarget.dragInfo.offsetY = null;
	} else if (!currentOutlineTarget.closedAt) { // if user is still drawing
		// console.log(currentOutlineTarget.almostClosedAt)

		if (currentOutlineTarget.almostClosedAt) {
			if (instructionStepPlayed < 2) instructionStepPlayed = 2;

			const userPoints = currentOutlineTarget.userPoints;

			currentOutlineTarget.closedAt = Date.now();
			currentOutlineTarget.userPointsResampled = resamplePoints(
				currentOutlineTarget.userPoints,
				pointCount,
				targetPoints[0]
			);
			currentOutlineTarget.accuracy = compareShapes(
				targetPoints,
				currentOutlineTarget.userPointsResampled
			);
			currentOutlineTarget.targetHole = {
				x: random(100, gameWidth-100),
				y: random(100, gameHeight-100),
				createdAt: Date.now()
			};

			let minX = userPoints[0].x;
			let maxX = userPoints[0].x;
			let minY = userPoints[0].y;
			let maxY = userPoints[0].y;
			for (let i = 1; i < userPoints.length; i++) {
				const userPoint = userPoints[i];
				if (userPoint.x < minX) minX = userPoint.x;
				if (userPoint.x > maxX) maxX = userPoint.x;
				if (userPoint.y < minY) minY = userPoint.y;
				if (userPoint.y > maxY) maxY = userPoint.y;
			}
			// const sum = createVector(0, 0);
			// for (const vector of shapeVectors) {
			// 	sum.add(vector);
			// }
			// sum.div(shapeVectors.length);
			currentOutlineTarget.userCenterX = (minX + maxX) / 2;
			currentOutlineTarget.userCenterY = (minY + maxY) / 2;
			// console.log("center x: " + centerX);
			// console.log("center y: " + centerY);

			if (currentOutlineTarget.accuracy < 0.2) {
				playOnce(audios.sus);
			} else {
				playOnce(audios.drawSuccess);
			}
		}
	}

	if (currentOutlineTarget.userCanDrop) {
		playOnce(audios.win);
		console.log("can drop");
		console.log(currentOutlineTarget.dropAccuracy);
		currentOutlineTarget.userCanDrop = false;
		currentOutlineTarget.gameEnded = true;
		currentOutlineTarget.gameEndedAt = Date.now();
		const gameStats = {
			drawAccuracy: currentOutlineTarget.accuracy,
			dragAccuracy: currentOutlineTarget.dropAccuracy,
		};
		const exerciseAttempts = JSON.parse(localStorage.getItem("exercise1Attempts") || "[]");
		exerciseAttempts.push(gameStats);
		localStorage.setItem("exercise1Attempts", JSON.stringify(exerciseAttempts));
	}
}

function drawTargetShape(alpha) {
	// console.log(alpha);
	stroke(0, 0, 0, alpha*255);
	strokeWeight(1);
	drawingContext.setLineDash([10, 15]);
	noFill();

	if (currentOutlineTarget.type === "circle") {
		circle(
			currentOutlineTarget.x,
			currentOutlineTarget.y,
			currentOutlineTarget.diameter
		);
	} else if (currentOutlineTarget.type === "rectangle") {
		rect(
			currentOutlineTarget.x-currentOutlineTarget.width/2,
			currentOutlineTarget.y-currentOutlineTarget.height/2,
			currentOutlineTarget.width,
			currentOutlineTarget.height
		);
	}

	drawingContext.setLineDash([]);
}

function drawUserOutline() {
	const userPoints = currentOutlineTarget.userPoints;
	strokeWeight(4);
	stroke(0);
	// console.log("draw outline");
	// console.log(currentOutlineTarget.closedAt);
	if (currentOutlineTarget.almostClosedAt) {
		fill(0, 255, 0, Math.min(30, (Date.now()-currentOutlineTarget.almostClosedAt)/3));
	}
	if (currentOutlineTarget.closedAt) {
		// console.log("other")
		fill(
			0, 255, 0,
			(30+Math.min(60, (Date.now()-currentOutlineTarget.closedAt)/3))*
			((currentOutlineTarget.userCanDrop || currentOutlineTarget.gameEnded) ? (1-currentOutlineTarget.dropAccuracy) : 1)
		);
	}
	beginShape();

	const overallOffsetX = currentOutlineTarget.offsetX+currentOutlineTarget.dragInfo.offsetX;
	const overallOffsetY = currentOutlineTarget.offsetY+currentOutlineTarget.dragInfo.offsetY;

	textSize(50);
	// text(String(currentOutlineTarget.offsetX), 50, 100);
	// text(String(currentOutlineTarget.dragInfo.offsetWidth), 50, 150);
	// text(String(overallOffsetX), 50, 200);

	// console.log(currentOutlineTarget.offsetX);
	// console.log(currentOutlineTarget.dragInfo.offsetX)
	// console.log(overallOffsetX)

	for (let i = 0; i < userPoints.length; i++) {
		// const fromPoint = userPoints[i-1];
		// const toPoint = userPoints[i];
		const point = userPoints[i];
		// line(fromPoint.x, fromPoint.y, toPoint.x, toPoint.y);
		// TODO: green glowing trail
		vertex(point.x+overallOffsetX, point.y+overallOffsetY);
		// vertex(300, 400);
		// vertex(200, 400);
	}
	// endShape(CLOSE);
	endShape();

	// calculate where to place the center of the outlined shape
	if (currentOutlineTarget.closedAt) {
		// const shapeVectors = userPoints.map(point =>
		// 	createVector(point.x+overallOffsetX, point.y+overallOffsetY)
		// );
		// currentOutlineTarget.userCenterX;
		// currentOutlineTarget.userCenterY
		drawHoleTarget(
			currentOutlineTarget.userCenterX + overallOffsetX,
			currentOutlineTarget.userCenterY + overallOffsetY
		);
	}

	if (!currentOutlineTarget.closedAt) {
		const lastDrawnPoint = getLastDrawnPoint();
		if (lastDrawnPoint) {
			noStroke();
			fill(0, 255, 0, 128);
			circle(lastDrawnPoint.x, lastDrawnPoint.y, drawingToleranceR*0.8);
		}
	}
}

function drawHole() {
	const targetHole = currentOutlineTarget.targetHole;
	
	if (!targetHole) alert("no hole to draw");

	drawingContext.save();

	const targetShapeAlpha =
		Math.min(1, (Date.now()-targetHole.createdAt)/100);

	drawingContext.globalAlpha = targetShapeAlpha;

	// console.log(targetShapeAlpha);

	const fillAlphaFadePercent = Math.max(
		currentOutlineTarget.gameEnded ? (1-(Date.now()-currentOutlineTarget.gameEndedAt)/80) : 1,
		0
	);

	if (currentOutlineTarget.userCanDrop || currentOutlineTarget.gameEnded) {
		fill(0, 255, 0, currentOutlineTarget.dropAccuracy * 150 * fillAlphaFadePercent);
	} else {
		fill(220);
	}
	// fill(255, 0, 0);
	if (currentOutlineTarget.type === "circle") {
		circle(
			targetHole.x,
			targetHole.y,
			currentOutlineTarget.diameter
		);
	} else if (currentOutlineTarget.type === "rectangle") {
		rect(
			targetHole.x-currentOutlineTarget.width/2,
			targetHole.y-currentOutlineTarget.height/2,
			currentOutlineTarget.width,
			currentOutlineTarget.height
		);
	}

	// console.log(alpha);
	stroke(0);
	// stroke(0, 0, 0, targetShapeAlpha*200);
	strokeWeight(2);
	// drawingContext.setLineDash([10, 15]);
	noFill();

	drawingContext.save();

	// drawingContext.save();
	drawingContext.globalCompositeOperation = "source-atop";
	drawingContext.shadowOffsetX = 5;
	drawingContext.shadowOffsetY = 5;
	drawingContext.shadowBlur = 4;
	drawingContext.shadowColor = "rgba(0, 0, 0, 0.7)";
	
	if (currentOutlineTarget.type === "circle") {
		circle(
			targetHole.x,
			targetHole.y,
			currentOutlineTarget.diameter*1.3
		);
	} else if (currentOutlineTarget.type === "rectangle") {
		// fill("black");
		// console.table({	
		// 	targetX: targetHole.x,
		// 	targetY: targetHole.y,
		// 	x:targetHole.x-currentOutlineTarget.width/2,
		// 	y:targetHole.y-currentOutlineTarget.height/2,
		// 	width:currentOutlineTarget.width,
		// 	height:currentOutlineTarget.height})
		// fill(0);
		// rect(
		// 	targetHole.x-currentOutlineTarget.width/2+10,
		// 	targetHole.y-currentOutlineTarget.height/2+10,
		// 	currentOutlineTarget.width-20,
		// 	currentOutlineTarget.height-20
		// );
	}

	drawingContext.restore();

	drawHoleTarget(targetHole.x, targetHole.y);

	drawingContext.restore();
	
	// drawingContext.setLineDash([]);
}

function drawHoleTarget(x, y) {
	stroke(100);
	// strokeCap(PROJECT);
	strokeWeight(10);
	line(x-25, y, x+25, y);
	line(x, y-25, x, y+25);
}

/* #region Accuracy Math */

function shapeToVector(numPoints) {
	const points = [];

	const { x, y } = currentOutlineTarget;
	
	if (currentOutlineTarget.type === "circle") {
		const radius = currentOutlineTarget.diameter/2;
		const incrementBy = TWO_PI / numPoints;
		for (let radians = 0; radians < TWO_PI; radians += incrementBy) {
			points.push({
				x: x + radius * Math.cos(radians),
				y: y + radius * Math.sin(radians)
			});
		}
	} else if (currentOutlineTarget.type === "rectangle") {
		const width = currentOutlineTarget.width;
		const height = currentOutlineTarget.height;

		const topY = currentOutlineTarget.y-height/2;
		const bottomY = currentOutlineTarget.y+height/2;
		const leftX = currentOutlineTarget.x-width/2;
		const rightX = currentOutlineTarget.x+width/2;
		
		const perimeter = width*2+height*2;
		const incrementDistance = perimeter/numPoints;

		// let lastX = topLeftX;
		// let lastY = topLeftY;
		// let elapsedDistance = 0;

		// points.push({ x: lastX, y: lastY });

		// for (let elapsedDistance = 0; elapsedDistance < perimeter; lastX += incrementDistance) {
		// 	lastX += incrementDistance;
		// 	points.push({ x: lastX, y: lastY });
		// }

		// if (lastX !== topRightX || lastY !== topRightY) {
		// 	lastX = topRightX;
		// 	lastY = topRightY;
		// 	points.push({ x: topRightX, y: topRightY });
		// }

		// let distance;
		// let lastX = topLeftX;
		// let lastY = topLeftY;
		// let elapsedDistance = 0;

		for (let i = 0; i < numPoints; i++) {
			const targetDistance = i * incrementDistance;
			if (targetDistance < width) {
				points.push({
					x: leftX + targetDistance,
					y: topY,
				});
			} else if (targetDistance < width + height) {
				points.push({
					x: rightX,
					y: topY + (targetDistance - width),
				});
			} else if (targetDistance < 2*width + height) {
				points.push({
					x: rightX - (targetDistance - (width+height)),
					y: bottomY,
				});
			} else {
				points.push({
					x: leftX,
					y: topY + height - (targetDistance - (2*width + height)),
				});
			}
		}

		// points.push({ x: topRightX, y: topRightY });
		// points.push({ x: bottomRightX, y: bottomRightY });
		// points.push({ x: bottomLeftX, y: bottomLeftY });
	}

	console.log(points);

	return points;
}

function resamplePoints(ogPoints, numPoints, targetStart) {
	if (ogPoints.length >= 2) {
		const newPoints = [];

		let totalDistance = 0;

		const closestPoint = [...ogPoints].sort((a, b) =>
			dist(a.x, a.y, targetStart.x, targetStart.y) -
			dist(b.x, b.y, targetStart.x, targetStart.y)	
		)[0];

		// console.log(closestPoint);

		// console.log(dist(closestPoint[0].x, closestPoint[0].y, targetStart.x, targetStart.y));

		const startIndex = ogPoints.indexOf(closestPoint);

		const sortedPoints = [
			...ogPoints.slice(startIndex, ogPoints.length),
			...ogPoints.slice(0, startIndex)
		];

		console.log(ogPoints.length);
		console.log(sortedPoints.length);

		for (let i = 1; i < sortedPoints.length; i++) {
			const pointA = sortedPoints[i-1];
			const pointB = sortedPoints[i];
			const distanceBetween = dist(
				pointA.x,
				pointA.y,
				pointB.x,
				pointB.y
			);
			pointB.distanceFromLast = distanceBetween;
			totalDistance += distanceBetween;
		}

		// console.log(totalDistance);

		const targetSteps = totalDistance / numPoints;

		newPoints.push({
			x: sortedPoints[0].x,
			y: sortedPoints[0].y
		});

		let elapsedDistance = 0;
		for (let i = 1; i < sortedPoints.length; i++) {
			elapsedDistance += sortedPoints[i].distanceFromLast;
			// console.log("distance: " + elapsedDistance);
			// console.log("target: " + newPoints.length*targetSteps);
			if (elapsedDistance >= newPoints.length*targetSteps) {
				// elapsedDistance = 0;
				newPoints.push({
					x: sortedPoints[i].x,
					y: sortedPoints[i].y
				});
				if (newPoints.length >= numPoints) break;
			}
		}

		return newPoints;
	} else {
		throw new Error("error. points should never be less than 2.");
	}
}

function compareShapes(shapeA, shapeB) {
	const pointCount = shapeA.length;

	const maxError = 200;

	const errorPercentsDir1 = [];
	try {
		for (let i = 0; i < pointCount; i++) {
			const pointA = shapeA[i];
			const pointB = shapeB[i];
			const distance = dist(
				pointA.x,
				pointA.y,
				pointB.x,
				pointB.y
			);
			// totalScore -= distance / 1000;
			errorPercentsDir1.push(Math.min(100, (distance / maxError)*100));
		}
	} catch {
		alert("error. ran out of points.");
	}
	
	const reversedShapeA = [shapeA[0], ...shapeA.slice(1).toReversed()];
	const errorPercentsDir2 = [];
	for (let i = 0; i < pointCount; i++) {
		const pointA = reversedShapeA[i];
		const pointB = shapeB[i];
		const distance = dist(
			pointA.x,
			pointA.y,
			pointB.x,
			pointB.y
		);
		// totalScore -= distance / 1000;
		errorPercentsDir2.push(Math.min(100, (distance / maxError)*100));
	}

	const accuracyPercentDir1 = 100 -
		errorPercentsDir1
			.reduce((sum, current) => sum + current)
			/ errorPercentsDir1.length;
	const accuracyPercentDir2 = 100 -
		errorPercentsDir2
			.reduce((sum, current) => sum + current)
			/ errorPercentsDir2.length;

	console.log(errorPercentsDir1);
	console.log(errorPercentsDir2);
	console.log(`1: ${accuracyPercentDir1}%`);
	console.log(`2: ${accuracyPercentDir2}%`);

	// const accuracyPercent = Math.round(
	// 	Math.max(accuracyPercentDir1, accuracyPercentDir2)
	// 	*100
	// )/100;

	const accuracyPercent = Math.max(accuracyPercentDir1, accuracyPercentDir2);

	return accuracyPercent/100;
}

function drawPoints(points, fillColor) {
	if (!points) return;
	noStroke();
	fill(fillColor);
	textSize(20);
	if (fillColor == "orange") {
		points = [points[0], ...points.slice(1).toReversed()];
	}
	for (let i = 0; i < points.length; i++) {
		const point = points[i];
		text(`#${i}`, point.x, point.y);
		circle(point.x, point.y, 10);
	}
	// for (let i = 0; i < points.length; i++) {
	// 	const point = points.toReversed()[i];
	// 	circle(point.x, point.y, 10+i);
	// }
}

/* #endregion */
