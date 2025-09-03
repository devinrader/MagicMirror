global.moment = require("moment-timezone");
global.luxon = require("luxon");
const { performWebRequest, formatTime, getWeekNumber } = require("../../../../modules/default/utils");

describe("Default modules utils tests", () => {
	describe("performWebRequest", () => {
		const locationHost = "localhost:8080";
		const locationProtocol = "http";

		let fetchResponse;
		let fetchMock;
		let urlToCall;

		beforeEach(() => {
			fetchResponse = new Response();
			global.fetch = jest.fn(() => Promise.resolve(fetchResponse));
			fetchMock = global.fetch;
		});

		describe("When using cors proxy", () => {
			Object.defineProperty(global, "location", {
				value: {
					host: locationHost,
					protocol: locationProtocol
				}
			});

			it("Calls correct URL once", async () => {
				urlToCall = "http://www.test.com/path?param1=value1";

				await performWebRequest(urlToCall, "json", true);

				expect(fetchMock.mock.calls).toHaveLength(1);
				expect(fetchMock.mock.calls[0][0]).toBe(`${locationProtocol}//${locationHost}/cors?url=${urlToCall}`);
			});

			it("Sends correct headers", async () => {
				urlToCall = "http://www.test.com/path?param1=value1";

				const headers = [
					{ name: "header1", value: "value1" },
					{ name: "header2", value: "value2" }
				];

				await performWebRequest(urlToCall, "json", true, headers);

				expect(fetchMock.mock.calls).toHaveLength(1);
				expect(fetchMock.mock.calls[0][0]).toBe(`${locationProtocol}//${locationHost}/cors?sendheaders=header1:value1,header2:value2&url=${urlToCall}`);
			});
		});

		describe("When not using cors proxy", () => {
			it("Calls correct URL once", async () => {
				urlToCall = "http://www.test.com/path?param1=value1";

				await performWebRequest(urlToCall);

				expect(fetchMock.mock.calls).toHaveLength(1);
				expect(fetchMock.mock.calls[0][0]).toBe(urlToCall);
			});

			it("Sends correct headers", async () => {
				urlToCall = "http://www.test.com/path?param1=value1";
				const headers = [
					{ name: "header1", value: "value1" },
					{ name: "header2", value: "value2" }
				];

				await performWebRequest(urlToCall, "json", false, headers);

				const expectedHeaders = { headers: { header1: "value1", header2: "value2" } };
				expect(fetchMock.mock.calls).toHaveLength(1);
				expect(fetchMock.mock.calls[0][1]).toStrictEqual(expectedHeaders);
			});
		});

		describe("When receiving json format", () => {
			it("Returns undefined when no data is received", async () => {
				urlToCall = "www.test.com";

				const response = await performWebRequest(urlToCall);

				expect(response).toBeUndefined();
			});

			it("Returns object when data is received", async () => {
				urlToCall = "www.test.com";
				fetchResponse = new Response("{\"body\": \"some content\"}");

				const response = await performWebRequest(urlToCall);

				expect(response.body).toBe("some content");
			});

			it("Returns expected headers when data is received", async () => {
				urlToCall = "www.test.com";
				fetchResponse = new Response("{\"body\": \"some content\"}", { headers: { header1: "value1", header2: "value2" } });

				const response = await performWebRequest(urlToCall, "json", false, undefined, ["header1"]);

				expect(response.headers).toHaveLength(1);
				expect(response.headers[0].name).toBe("header1");
				expect(response.headers[0].value).toBe("value1");
			});
		});
	});

	describe("formatTime", () => {
		const time = new Date();

		beforeEach(async () => {
			time.setHours(13, 13);
		});

		it("should convert correctly according to the config", () => {
			expect(
				formatTime(
					{
						timeFormat: 24
					},
					time
				)
			).toBe("13:13");
			expect(
				formatTime(
					{
						showPeriod: true,
						showPeriodUpper: true,
						timeFormat: 12
					},
					time
				)
			).toBe("1:13 PM");
			expect(
				formatTime(
					{
						showPeriod: true,
						showPeriodUpper: false,
						timeFormat: 12
					},
					time
				)
			).toBe("1:13 PM");
			expect(
				formatTime(
					{
						showPeriod: false,
						timeFormat: 12
					},
					time
				)
			).toBe("1:13");
		});
	});

	describe("getWeekNumber", () => {
		it("should return the correct week number for known dates", () => {
			// Test with January 1, 2024 (Monday) - should be week 1
			const jan1_2024 = new Date(2024, 0, 1); // January 1, 2024
			expect(getWeekNumber(jan1_2024)).toBe(1);

			// Test with January 7, 2024 (Sunday) - should be week 1
			const jan7_2024 = new Date(2024, 0, 7); // January 7, 2024
			expect(getWeekNumber(jan7_2024)).toBe(1);

			// Test with January 8, 2024 (Monday) - should be week 2
			const jan8_2024 = new Date(2024, 0, 8); // January 8, 2024
			expect(getWeekNumber(jan8_2024)).toBe(2);

			// Test with December 31, 2023 (Sunday) - should be week 52 of 2023
			const dec31_2023 = new Date(2023, 11, 31); // December 31, 2023
			expect(getWeekNumber(dec31_2023)).toBe(52);
		});

		it("should use current date when no parameter is provided", () => {
			const currentWeek = getWeekNumber();
			expect(typeof currentWeek).toBe("number");
			expect(currentWeek).toBeGreaterThan(0);
			expect(currentWeek).toBeLessThanOrEqual(53);
		});

		it("should handle edge cases correctly", () => {
			// Test with leap year
			const feb29_2024 = new Date(2024, 1, 29); // February 29, 2024 (leap year)
			const weekNumber = getWeekNumber(feb29_2024);
			expect(weekNumber).toBeGreaterThan(0);
			expect(weekNumber).toBeLessThanOrEqual(53);

			// Test with year boundary
			const dec31_2024 = new Date(2024, 11, 31); // December 31, 2024
			const weekNumberDec = getWeekNumber(dec31_2024);
			expect(weekNumberDec).toBeGreaterThan(0);
			expect(weekNumberDec).toBeLessThanOrEqual(53);
		});

		it("should return consistent results for the same date", () => {
			const testDate = new Date(2024, 5, 15); // June 15, 2024
			const week1 = getWeekNumber(testDate);
			const week2 = getWeekNumber(testDate);
			expect(week1).toBe(week2);
		});
	});
});
