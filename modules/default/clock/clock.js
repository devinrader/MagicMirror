/* global SunCalc, formatTime, getWeekNumber, luxon */

Module.register("clock", {
	// Module config defaults.
	defaults: {
		displayType: "digital", // options: digital, analog, both

		timeFormat: config.timeFormat,
		timezone: null,

		displaySeconds: true,
		showPeriod: true,
		showPeriodUpper: false,
		clockBold: false,
		showDate: true,
		showTime: true,
		showWeek: false, // options: true, false, 'short'
		dateFormat: "dddd, LL",
		sendNotifications: false,
		sendHourNotifications: false,
		sendDateNotifications: false,

		/* specific to the analog clock */
		analogSize: "200px",
		analogFace: "simple", // options: 'none', 'simple', 'face-###' (where ### is 001 to 012 inclusive)
		analogPlacement: "bottom", // options: 'top', 'bottom', 'left', 'right'
		analogShowDate: "top", // OBSOLETE, can be replaced with analogPlacement and showTime, options: false, 'top', or 'bottom'
		secondsColor: "#888888", // DEPRECATED, use CSS instead. Class "clock-second-digital" for digital clock, "clock-second" for analog clock.

		showSunTimes: false, // options: true, false, 'disableNextEvent'
		showMoonTimes: false, // options: false, 'times' (rise/set), 'percent' (lit percent), 'phase' (current phase), or 'both' (percent & phase)
		lat: 47.630539,
		lon: -122.344147
	},
	// Define required scripts.
	getScripts () {
		return ["luxon.js", "suncalc.js"];
	},
	// Define styles.
	getStyles () {
		return ["clock_styles.css"];
	},
	// Define start sequence.
	start () {
		Log.info(`Starting module: ${this.name}`);

		// Log notification configuration
		if (this.config.sendHourNotifications) {
			Log.info("CLOCK_HOUR notifications enabled");
		}
		if (this.config.sendDateNotifications) {
			Log.info("CLOCK_DATE notifications enabled");
		}
		if (this.config.timezone) {
			Log.info(`Clock timezone: ${this.config.timezone}`);
		}

		// Schedule update interval.
		const now = new Date();
		this.second = now.getSeconds();
		this.minute = now.getMinutes();
		this.hour = now.getHours();
		this.date = now.toDateString();

		// Calculate how many ms should pass until next update depending on if seconds is displayed or not
		const delayCalculator = (reducedSeconds) => {
			const EXTRA_DELAY = 50; // Deliberate imperceptible delay to prevent off-by-one timekeeping errors
			const now = new Date();

			if (this.config.displaySeconds) {
				return 1000 - now.getMilliseconds() + EXTRA_DELAY;
			} else {
				return (60 - reducedSeconds) * 1000 - now.getMilliseconds() + EXTRA_DELAY;
			}
		};

		// A recursive timeout function instead of interval to avoid drifting
		const notificationTimer = () => {
			this.updateDom();

			if (this.config.sendNotifications) {
				// If seconds is displayed CLOCK_SECOND-notification should be sent (but not when CLOCK_MINUTE-notification is sent)
				if (this.config.displaySeconds) {
					this.second = new Date().getSeconds();
					if (this.second !== 0) {
						this.sendNotification("CLOCK_SECOND", this.second);
						setTimeout(notificationTimer, delayCalculator(0));
						return;
					}
				}

				// If minute changed or seconds isn't displayed send CLOCK_MINUTE-notification
				this.minute = new Date().getMinutes();
				Log.info(`CLOCK_MINUTE notification: ${this.minute}`);
				this.sendNotification("CLOCK_MINUTE", this.minute);
			}

			// Check for hour change and send CLOCK_HOUR notification if enabled
			if (this.config.sendHourNotifications) {
				const currentTime = this.getCurrentTime();
				const currentHour = currentTime.localDateTime.getHours();

				if (this.hour !== currentHour) {
					this.hour = currentHour;

					// Calculate 12-hour format
					const hour12 = currentHour === 0 ? 12 : (currentHour > 12 ? currentHour - 12 : currentHour);

					Log.info(`CLOCK_HOUR notification: ${currentHour}:00 (24h) / ${hour12}:00 (12h)`);

					this.sendNotification("CLOCK_HOUR", {
						hour24: currentHour,
						hour12: hour12,
						localDateTime: currentTime.localDateTime,
						utcDateTime: currentTime.utcDateTime
					});
				}
			}

			// Check for date change and send CLOCK_DATE notification if enabled
			if (this.config.sendDateNotifications) {
				const currentTime = this.getCurrentTime();
				const currentDate = currentTime.localDateTime.toDateString();

				if (this.date !== currentDate) {
					this.date = currentDate;

					Log.info(`CLOCK_DATE notification: ${currentDate} (Local: ${currentTime.localDateTime.toISOString()}, UTC: ${currentTime.utcDateTime.toISOString()})`);

					this.sendNotification("CLOCK_DATE", {
						localDateTime: currentTime.localDateTime,
						utcDateTime: currentTime.utcDateTime
					});
				}
			}

			setTimeout(notificationTimer, delayCalculator(0));
		};

		// Set the initial timeout with the amount of seconds elapsed as
		// reducedSeconds, so it will trigger when the minute changes
		setTimeout(notificationTimer, delayCalculator(this.second));
	},

	// Helper method to get timezone-aware current time
	getCurrentTime () {
		let now = new Date();
		let luxonNow = null;

		// Use clock config timezone if set, otherwise use system timezone
		if (this.config.timezone) {
			luxonNow = luxon.DateTime.now().setZone(this.config.timezone);
			now = luxonNow.toJSDate();
		} else {
			luxonNow = luxon.DateTime.now();
		}

		return {
			localDateTime: now,
			utcDateTime: luxon.DateTime.now().toUTC().toJSDate(),
			luxonDateTime: luxonNow
		};
	},
	// Override dom generator.
	getDom () {
		const wrapper = document.createElement("div");
		wrapper.classList.add("clock-grid");

		/************************************
		 * Create wrappers for analog and digital clock
		 */
		const analogWrapper = document.createElement("div");
		analogWrapper.className = "clock-circle";
		const digitalWrapper = document.createElement("div");
		digitalWrapper.className = "digital";

		/************************************
		 * Create wrappers for DIGITAL clock
		 */
		const dateWrapper = document.createElement("div");
		const timeWrapper = document.createElement("div");
		const hoursWrapper = document.createElement("span");
		const minutesWrapper = document.createElement("span");
		const secondsWrapper = document.createElement("sup");
		const periodWrapper = document.createElement("span");
		const sunWrapper = document.createElement("div");
		const moonWrapper = document.createElement("div");
		const weekWrapper = document.createElement("div");

		// Style Wrappers
		dateWrapper.className = "date normal medium";
		timeWrapper.className = "time bright large light";
		hoursWrapper.className = "clock-hour-digital";
		minutesWrapper.className = "clock-minute-digital";
		secondsWrapper.className = "clock-second-digital dimmed";
		sunWrapper.className = "sun dimmed small";
		moonWrapper.className = "moon dimmed small";
		weekWrapper.className = "week dimmed medium";

		// Set content of wrappers.
		let now = new Date();
		let luxonNow = null;

		// Use Luxon only for timezone handling
		if (this.config.timezone) {
			luxonNow = luxon.DateTime.now().setZone(this.config.timezone);
			now = luxonNow.toJSDate();
		}

		if (this.config.showDate) {
			// Use Luxon for date formatting (complex format strings)
			const dateToFormat = luxonNow || luxon.DateTime.fromJSDate(now);
			const luxonFormat = this.convertMomentFormatToLuxon(this.config.dateFormat);
			dateWrapper.innerHTML = dateToFormat.toFormat(luxonFormat);
			digitalWrapper.appendChild(dateWrapper);
		}

		if (this.config.displayType !== "analog" && this.config.showTime) {
			// Use native JavaScript for simple time formatting
			const hours = now.getHours();
			const minutes = now.getMinutes();
			const seconds = now.getSeconds();

			// Format hours based on 12/24 hour format
			let displayHours;
			if (this.config.timeFormat === 24) {
				displayHours = hours.toString().padStart(2, "0");
			} else {
				displayHours = (hours % 12 || 12).toString();
			}

			// Format minutes and seconds
			const displayMinutes = minutes.toString().padStart(2, "0");
			const displaySeconds = seconds.toString().padStart(2, "0");

			// Format AM/PM
			const period = hours >= 12 ? "pm" : "am";
			const displayPeriod = this.config.showPeriodUpper ? period.toUpperCase() : period;

			hoursWrapper.innerHTML = displayHours;
			minutesWrapper.innerHTML = displayMinutes;

			timeWrapper.appendChild(hoursWrapper);
			if (this.config.clockBold) {
				minutesWrapper.classList.add("bold");
			} else {
				timeWrapper.innerHTML += ":";
			}
			timeWrapper.appendChild(minutesWrapper);
			if (this.config.displaySeconds) {
				secondsWrapper.innerHTML = displaySeconds;
				timeWrapper.appendChild(secondsWrapper);
			}
			if (this.config.showPeriod && this.config.timeFormat !== 24) {
				periodWrapper.innerHTML = displayPeriod;
				timeWrapper.appendChild(periodWrapper);
			}
			digitalWrapper.appendChild(timeWrapper);
		}

		/****************************************************************
		 * Create wrappers for Sun Times, only if specified in config
		 */
		if (this.config.showSunTimes) {
			const sunTimes = SunCalc.getTimes(now, this.config.lat, this.config.lon);
			const currentLuxonTime = luxonNow || luxon.DateTime.fromJSDate(now);
			const isVisible = currentLuxonTime >= luxon.DateTime.fromJSDate(sunTimes.sunrise) && currentLuxonTime <= luxon.DateTime.fromJSDate(sunTimes.sunset);
			let sunWrapperInnerHTML = "";

			if (this.config.showSunTimes !== "disableNextEvent") {
				let nextEvent;
				const sunriseTime = luxon.DateTime.fromJSDate(sunTimes.sunrise);
				const sunsetTime = luxon.DateTime.fromJSDate(sunTimes.sunset);

				if (currentLuxonTime < sunriseTime) {
					nextEvent = sunriseTime;
				} else if (currentLuxonTime < sunsetTime) {
					nextEvent = sunsetTime;
				} else {
					const tomorrowSunTimes = SunCalc.getTimes(currentLuxonTime.plus({ days: 1 }).toJSDate(), this.config.lat, this.config.lon);
					nextEvent = luxon.DateTime.fromJSDate(tomorrowSunTimes.sunrise);
				}
				const untilNextEvent = nextEvent.diff(currentLuxonTime, ["hours", "minutes"]);
				const untilNextEventString = `${Math.floor(untilNextEvent.hours)}h ${Math.floor(untilNextEvent.minutes)}m`;

				sunWrapperInnerHTML = `<span class="${isVisible ? "bright" : ""}"><i class="fas fa-sun" aria-hidden="true"></i> ${untilNextEventString}</span>`;
			}

			sunWrapperInnerHTML += `<span><i class="fas fa-arrow-up" aria-hidden="true"></i> ${formatTime(this.config, sunTimes.sunrise)}</span>`
			  + `<span><i class="fas fa-arrow-down" aria-hidden="true"></i> ${formatTime(this.config, sunTimes.sunset)}</span>`;

			sunWrapper.innerHTML = sunWrapperInnerHTML;
			digitalWrapper.appendChild(sunWrapper);
		}

		/****************************************************************
		 * Create wrappers for Moon Times, only if specified in config
		 */
		if (this.config.showMoonTimes) {
			const moonIllumination = SunCalc.getMoonIllumination(now);
			const moonTimes = SunCalc.getMoonTimes(now, this.config.lat, this.config.lon);
			const moonRise = moonTimes.rise;
			let moonSet;
			if (moonTimes.set && moonTimes.rise && moonTimes.set > moonTimes.rise) {
				moonSet = moonTimes.set;
			} else {
				// Add one day using native JavaScript
				const nextDay = new Date(now.getTime() + 24 * 60 * 60 * 1000);
				const nextMoonTimes = SunCalc.getMoonTimes(nextDay, this.config.lat, this.config.lon);
				moonSet = nextMoonTimes.set;
			}
			const isVisible = (moonRise && moonSet && now >= luxon.DateTime.fromJSDate(moonRise) && now <= luxon.DateTime.fromJSDate(moonSet)) || moonTimes.alwaysUp === true;
			const showFraction = ["both", "percent"].includes(this.config.showMoonTimes);
			const showUnicode = ["both", "phase"].includes(this.config.showMoonTimes);
			const illuminatedFractionString = `${Math.round(moonIllumination.fraction * 100)}%`;
			const image = showUnicode ? [..."🌑🌒🌓🌔🌕🌖🌗🌘"][Math.floor(moonIllumination.phase * 8)] : "<i class=\"fas fa-moon\" aria-hidden=\"true\"></i>";

			moonWrapper.innerHTML
				= `<span class="${isVisible ? "bright" : ""}">${image} ${showFraction ? illuminatedFractionString : ""}</span>`
				  + `<span><i class="fas fa-arrow-up" aria-hidden="true"></i> ${moonRise ? formatTime(this.config, moonRise) : "..."}</span>`
				  + `<span><i class="fas fa-arrow-down" aria-hidden="true"></i> ${moonSet ? formatTime(this.config, moonSet) : "..."}</span>`;
			digitalWrapper.appendChild(moonWrapper);
		}

		if (this.config.showWeek) {
			const weekNumber = getWeekNumber(now);
			if (this.config.showWeek === "short") {
				weekWrapper.innerHTML = this.translate("WEEK_SHORT", { weekNumber: weekNumber });
			} else {
				weekWrapper.innerHTML = this.translate("WEEK", { weekNumber: weekNumber });
			}

			digitalWrapper.appendChild(weekWrapper);
		}

		/****************************************************************
		 * Create wrappers for ANALOG clock, only if specified in config
		 */
		if (this.config.displayType !== "digital") {
			// If it isn't 'digital', then an 'analog' clock was also requested

			// Calculate the degree offset for each hand of the clock
			// Use the same time values we already calculated
			const second = now.getSeconds() * 6,
				minute = now.getMinutes() * 6 + second / 60,
				hour = ((now.getHours() % 12) / 12) * 360 + 90 + minute / 12;

			// Create wrappers
			analogWrapper.style.width = this.config.analogSize;
			analogWrapper.style.height = this.config.analogSize;

			if (this.config.analogFace !== "" && this.config.analogFace !== "simple" && this.config.analogFace !== "none") {
				analogWrapper.style.background = `url(${this.data.path}faces/${this.config.analogFace}.svg)`;
				analogWrapper.style.backgroundSize = "100%";

				// The following line solves issue: https://github.com/MagicMirrorOrg/MagicMirror/issues/611
				// analogWrapper.style.border = "1px solid black";
				analogWrapper.style.border = "rgba(0, 0, 0, 0.1)"; //Updated fix for Issue 611 where non-black backgrounds are used
			} else if (this.config.analogFace !== "none") {
				analogWrapper.style.border = "2px solid white";
			}
			const clockFace = document.createElement("div");
			clockFace.className = "clock-face";

			const clockHour = document.createElement("div");
			clockHour.id = "clock-hour";
			clockHour.style.transform = `rotate(${hour}deg)`;
			clockHour.className = "clock-hour";
			const clockMinute = document.createElement("div");
			clockMinute.id = "clock-minute";
			clockMinute.style.transform = `rotate(${minute}deg)`;
			clockMinute.className = "clock-minute";

			// Combine analog wrappers
			clockFace.appendChild(clockHour);
			clockFace.appendChild(clockMinute);

			if (this.config.displaySeconds) {
				const clockSecond = document.createElement("div");
				clockSecond.id = "clock-second";
				clockSecond.style.transform = `rotate(${second}deg)`;
				clockSecond.className = "clock-second";
				clockSecond.style.backgroundColor = this.config.secondsColor; /* DEPRECATED, to be removed in a future version , use CSS instead */
				clockFace.appendChild(clockSecond);
			}
			analogWrapper.appendChild(clockFace);
		}

		/*******************************************
		 * Update placement, respect old analogShowDate even if it's not needed anymore
		 */
		if (this.config.displayType === "analog") {
			// Display only an analog clock
			if (this.config.showDate) {
				// Add date to the analog clock
				const dateToFormat = luxonNow || luxon.DateTime.fromJSDate(now);
				const luxonFormat = this.convertMomentFormatToLuxon(this.config.dateFormat);
				dateWrapper.innerHTML = dateToFormat.toFormat(luxonFormat);
				wrapper.appendChild(dateWrapper);
			}
			if (this.config.analogShowDate === "bottom") {
				wrapper.classList.add("clock-grid-bottom");
			} else if (this.config.analogShowDate === "top") {
				wrapper.classList.add("clock-grid-top");
			}
			wrapper.appendChild(analogWrapper);
		} else if (this.config.displayType === "digital") {
			wrapper.appendChild(digitalWrapper);
		} else if (this.config.displayType === "both") {
			wrapper.classList.add(`clock-grid-${this.config.analogPlacement}`);
			wrapper.appendChild(analogWrapper);
			wrapper.appendChild(digitalWrapper);
		}

		// Return the wrapper to the dom.
		return wrapper;
	},

	// Helper method to convert moment format strings to Luxon format strings
	convertMomentFormatToLuxon (momentFormat) {
		// Common moment.js to Luxon format conversions
		const formatMap = {
			YYYY: "yyyy",
			YY: "yy",
			MMMM: "MMMM",
			MMM: "MMM",
			MM: "MM",
			M: "M",
			DD: "dd",
			D: "d",
			dddd: "cccc",
			ddd: "ccc",
			dd: "EE",
			d: "E",
			HH: "HH",
			H: "H",
			hh: "hh",
			h: "h",
			mm: "mm",
			m: "m",
			ss: "ss",
			s: "s",
			a: "a",
			A: "a",
			LL: "MMMM d, yyyy"
		};

		let luxonFormat = momentFormat;
		for (const [momentToken, luxonToken] of Object.entries(formatMap)) {
			luxonFormat = luxonFormat.replace(new RegExp(momentToken, "g"), luxonToken);
		}
		return luxonFormat;
	}


});
