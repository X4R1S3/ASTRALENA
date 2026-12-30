/**
 * ============================================================
 *  ASTRALENA
 *  Built by X4R1S3 INNOVATIONS
 * ============================================================
 *  Project Name    : ASTRALENA
 *  Developer       : X4R1S3
 *  Copyright       : © 2026 X4R1S3 INNOVATIONS. All Rights Reserved.
 *
 *  NOTICE:
 *  This project is officially registered under X4R1S3 INNOVATIONS.
 *  Unauthorized copying, cloning, modification, redistribution,
 *  or commercial use of this source code, in whole or in part,
 *  is strictly prohibited without prior written permission
 *  from the developer.
 *
 *  By accessing or using this project, you agree to respect
 *  the intellectual property rights of X4R1S3 INNOVATIONS.
 * ============================================================
 */

const VALID_CODES = [
    '1','7','20','27','30','31','32','33','34','36','39','40','41','43','44','45','46','47','48','49',
    '51','52','53','54','55','56','57','58','60','61','62','63','64','65','66','81','82','84','86',
    '90','91','92','93','94','95','98','212','213','216','218','220','221','222','223','224','225',
    '226','227','228','229','230','231','232','233','234','235','236','237','238','239','240','241',
    '242','243','244','245','246','247','248','249','250','251','252','253','254','255','256','257',
    '258','260','261','262','263','264','265','266','267','268','269','290','291','297','298','299',
    '350','351','352','353','354','355','356','357','358','359','370','371','372','373','374','375',
    '376','377','378','380','381','382','385','386','387','389','420','421','423','500','501','502',
    '503','504','505','506','507','508','509','590','591','592','593','594','595','596','597','598',
    '599','670','672','673','674','675','676','677','678','679','680','681','682','683','685','686',
    '687','688','689','690','691','692','850','852','853','855','856','880','886','960','961','962',
    '963','964','965','966','967','968','970','971','972','973','974','975','976','977','992','993',
    '994','995','996','998'
];

const SORTED_CODES = [...VALID_CODES].sort((a, b) => b.length - a.length);

function digitsOnly(jidOrNumber) {
    return String(jidOrNumber || '')
        .replace(/:[0-9]+@/, '@')
        .split('@')[0]
        .replace(/[^0-9]/g, '');
}

function hasValidCode(num) {
    const clean = digitsOnly(num);
    return SORTED_CODES.some(code => clean.startsWith(code));
}

function matchCode(jidOrNumber) {
    const clean = digitsOnly(jidOrNumber);
    if (!clean) return null;
    return SORTED_CODES.find(code => clean.startsWith(code)) || null;
}

function normalizeCode(input) {
    return String(input || '').replace(/[^0-9]/g, '').replace(/^0+/, '');
}

module.exports = { VALID_CODES, hasValidCode, matchCode, normalizeCode, digitsOnly };
