import { getData, TokenExpiredError } from '../api/fetch';
import { refreshToken } from '../api/refresh';
import { getOneUserData, insertUserData } from '../data/user';
import { FitBitUserIDData } from '../types';
import { ConfigType, DATA_HANDLERS, SCOPE_ACTIONS } from '../handlers/dataHandlers';
import { pool } from '../db/connection';
import { dateIsValid } from '../utils/date';
import fs from 'fs'


export async function processUserData(
  userData: FitBitUserIDData, 
  dateRange: string[],
  actionInput: ConfigType | 'all'
): Promise<void> {

  let currentUserData = userData;

  if (actionInput === 'all') {
    for (const action of SCOPE_ACTIONS) {
      const result = await processUserDataForDateRange(currentUserData, dateRange, action);
      if (result) {
        currentUserData = result;
      }
    }

  }
  else {
    await processUserDataForDateRange(currentUserData, dateRange, actionInput);
  }

}


export async function processUserDataForDateRange(
  userData: FitBitUserIDData, 
  dateRange: string[],
  actionInput: ConfigType
): Promise<FitBitUserIDData> {

  let currentUserData = userData;

  for (const date of dateRange) {
    const result = await processUserDataForDateAndAction(currentUserData, date, actionInput);
    if (result) {
      currentUserData = result;
    }
  }

  return currentUserData;
}



export async function processUserDataForDateAndAction(
  userData: FitBitUserIDData, 
  dateQueried: string,
  action: ConfigType
): Promise<void> {
  try {
    const handler = DATA_HANDLERS[action];
    if (!handler) return;
    
    if (!dateIsValid(userData.first_added, dateQueried)) return;

    const queriedData = await getData(userData, action, dateQueried);
    if (!queriedData) return;

    if (handler.checkFitbitAPIType(queriedData.dataFromQuery)) {
      fs.writeFileSync(
        `/home/eric/scriptToTestOutput/${action}_${userData.user_id}_${dateQueried}.json`,
        JSON.stringify(queriedData.dataFromQuery, null, 2)
      );
      console.log(`[SAVED] ${action} data → logs/${action}_${userData.user_id}_${dateQueried}.json`);
    } else {
      console.log(`Type mismatch for ${action} data - expected data type not found. The following data was found:`);
      console.log(queriedData.dataFromQuery);
    }
  } catch (err) {
    if (err instanceof TokenExpiredError) {
      console.log("Token expired, skipping.");
    } else {
      console.error(err);
    }
  }
}