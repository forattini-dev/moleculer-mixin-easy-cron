import { ServiceBroker } from "moleculer";

import CronMixin from ".."

const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const moleculerConfig = {
  logger: {
    type: "Console",
    options: {
      level: "warn",
    }
  },
}

const serviceConfig = {
  name: 'test',
  mixins: [CronMixin],
  settings: {
    cron: {
      logLevel: 'warn',
      defaults: {
        cron: {
          handlers: [ 
            async function (cron) { 
              this.logger.warn(`started ${cron.$name} cronjob`) 
            } 
          ],
        },
      },
    }
  },
  cronjobs: {
    async '@secondly'() {
      this.logger.warn('tick cronjob 1')
    },
    '*/2 * * * * *': {
      async handler() {
        this.logger.warn('tick cronjob 2')
      }
    },
  }
}

describe("Test 'main' service", () => {
  const broker = new ServiceBroker(moleculerConfig);
  broker.createService(serviceConfig);

  beforeAll(async () => { await broker.start() });
  afterAll(async () => { await broker.stop() });

  describe("Test cronjobs in action", () => {
    it("should fire up all cronjobs", async () => {
      await wait(5 * 1000)
    });
  });
})