import { CronJob } from "cron"
import { forIn, isFunction, merge } from "lodash-es"

const {
  TZ = 'UTC',
} = process.env

export default {
  settings: {
    cron: {
      timezone: TZ,
      logLevel: 'trace',

      defaults: {
        cron: {
          emit: false,
          active: true,
          handlers: [],
        },

        enums: {
          // normal recurring intervals
          '@secondly':          ['*',    '*',                '*',         '*',   '*', '*'  ].join(' '),
          '@fewSeconds':        ['*/15', '*',                '*',         '*',   '*', '*'  ].join(' '),
          '@twicePerMinute':    ['*/30', '*',                '*',         '*',   '*', '*'  ].join(' '),
          '@minutely':          ['5',    '*',                '*',         '*',   '*', '*'  ].join(' '),
          '@fewMinutes':        ['10',   '1,11,21,31,41,51', '*',         '*',   '*', '*'  ].join(' '),
          '@twicePerHour':      ['15',   '3,33',             '*',         '*',   '*', '*'  ].join(' '),
          '@hourly':            ['20',   '7',                '*',         '*',   '*', '*'  ].join(' '),
          '@fewHours':          ['25',   '14',               '*/3',       '*',   '*', '*'  ].join(' '),
          '@twicePerDay':       ['30',   '21',               '2,14',      '*',   '*', '*'  ].join(' '),
          '@daily':             ['35',   '11',               '0',         '*',   '*', '*'  ].join(' '),
          '@fewDays':           ['40',   '22',               '*',         '*/2', '*', '*'  ].join(' '),
          '@weekly':            ['45',   '17',               '1',         '*',   '*', '1'  ].join(' '),
          '@monthly':           ['50',   '34',               '1',         '1',   '*', '*'  ].join(' '),

          // business
          '@workingMinutes':    ['15',   '*',                '9-17',      '*',   '*', '1-5'].join(' '),
          '@workingHours':      ['55',   '2',                '9-17',      '*',   '*', '1-5'].join(' '),
          '@nonWorkingMinutes': ['15',   '*',                '0-6,20-23', '*',   '*', '*'  ].join(' '),
          '@nonWorkingHours':   ['55',   '2',                '0-6,20-23', '*',   '*', '*'  ].join(' '),
        }
      }
    },
  },

  cronjobs: {},

  created() {
    const { 
      defaults, 
      logLevel, 
      timezone, 
    } = this.settings.cron

    this.$cronjobs = {}
    this.logger[logLevel](`found ${Object.keys(this.schema.cronjobs).length} cronjobs`)

    if (this.schema.cronjobs) {
      forIn(this.schema.cronjobs, async (funOrObj, interval) => {
        let obj = merge({}, defaults.cron)
        const intervalTranslated = defaults.enums[interval] || interval

        obj.$name = interval
        obj.$interval = intervalTranslated

        if (isFunction(funOrObj)) {
          obj.handlers.push(funOrObj)
        } else {
          obj = merge(obj, funOrObj)
          obj.handlers.push(funOrObj.handler)
        }

        if (!obj.active || !obj.handlers.length) {
          this.logger[logLevel](`skipping cronjob: ${interval}`)
          return
        }

        if (!this.$cronjobs[intervalTranslated]) this.$cronjobs[intervalTranslated] = []

        let crons = obj.handlers.map(handler => new CronJob(intervalTranslated,
          handler.bind(this, obj),
          null,
          false,
          timezone
        ))

        obj.crons = crons

        if (obj.emit) crons.push(new CronJob(
          intervalTranslated,
          async function () {
            await this.broker.emit(`cron:${intervalTranslated}`)
          }.bind(this),
          null,
          false,
          timezone
        ))

        this.$cronjobs[intervalTranslated] = crons
      })
    }

    this.logger[logLevel]('cronjobs created...')
  },

  async started() {
    const { logLevel } = this.settings.cron

    Object.values(this.$cronjobs)
      .flatMap(crons => crons)
      .forEach(cron => cron.start())

    this.logger[logLevel]('cronjobs started!')
  },
};