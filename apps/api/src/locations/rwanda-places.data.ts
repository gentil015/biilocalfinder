// Written by a script from the official borders: district, sector and, for Kigali,
// cell. Each point is the middle of the area. Districts use their main town.
// Borders: WASAC rw-admin-boundary, MIT License,
// Copyright (c) 2021 Water and Sanitation Corporation, Ltd.
// Main towns: GeoNames, CC BY 4.0.

/** name latitude longitude, divided by semicolons to keep the file small. */
export interface DistrictPlaces {
  name: string;
  inKigali: boolean;
  town: [number, number];
  sectors: string;
  cells?: string;
}

export const RWANDA_DISTRICTS: DistrictPlaces[] = [
  {
    name: 'Nyarugenge',
    inKigali: true,
    town: [-1.992, 30.0289],
    sectors: 'Gitega -1.9534 30.0551;Kanyinya -1.9178 30.0025;Kigali -1.9792 30.019;Kimisagara -1.9529 30.0461;Mageregere -2.0419 30.036;Muhima -1.9412 30.0609;Nyakabanda -1.9695 30.045;Nyamirambo -1.9926 30.0433;Nyarugenge -1.9568 30.0643;Rwezamenyo -1.9713 30.0526',
    cells: 'Agatare -1.9685 30.0651;Akabahizi -1.9459 30.052;Akabeza -1.9546 30.056;Amahoro -1.9369 30.0602;Biryogo -1.9653 30.0618;Cyivugiza -1.9829 30.0412;Gacyamo -1.9634 30.0578;Gasharu -2.0051 30.0386;Kabasengerezi -1.9406 30.0613;Kabeza -1.9418 30.0543;Kabuguru -1.9677 30.0535;Kamuhoza -1.9597 30.0493;Kankuba -2.0278 30.0299;Katabaro -1.9552 30.0477;Kavumu -2.0399 30.0055;Kigarama -1.9575 30.0564;Kinyange -1.9605 30.058;Kiyovu -1.9541 30.0647;Kora -1.9512 30.0548;Mataba -2.0457 30.0699;Mumena -1.9787 30.056;Munanira -1.9651 30.0527;Mwendo -1.9863 30.0084;Ntungamo -2.0601 30.0082;Nyabugogo -1.9547 30.0177;Nyamweru -1.9256 30.0156;Nyarufunzo -2.0175 30.0524;Nyarurenzi -2.0454 30.0529;Nzove -1.9321 30.0013;Rugarama -1.9921 30.0429;Rugenge -1.9426 30.0693;Runzenze -2.055 30.0311;Ruriba -1.9742 30.0203;Rwampara -1.97 30.0601;Rwesero -2.0042 30.0213;Taba -1.8893 29.9898;Tetero -1.9407 30.0505;Ubumwe -1.9476 30.0706',
  },
  {
    name: 'Gasabo',
    inKigali: true,
    town: [-1.8914, 30.1422],
    sectors: 'Bumbogo -1.8878 30.1559;Gatsata -1.922 30.0423;Gikomero -1.8749 30.229;Gisozi -1.9178 30.0613;Jabana -1.8643 30.064;Jali -1.8825 30.0166;Kacyiru -1.9376 30.0805;Kimihurura -1.9543 30.0883;Kimironko -1.9384 30.1242;Kinyinya -1.9089 30.0965;Ndera -1.9336 30.1868;Nduba -1.8512 30.1127;Remera -1.9476 30.1061;Rusororo -1.9365 30.2359;Rutunga -1.8251 30.1744',
    cells: 'Agateko -1.8984 30.0347;Akamatamu -1.8702 30.0745;Bibare -1.9479 30.1315;Bisenga -1.9199 30.2685;Buhiza -1.8557 30.0176;Butare -1.8654 30.1283;Bweramvura -1.8734 30.0446;Bwiza -1.9414 30.2151;Cyaruzinge -1.9471 30.1918;Gacuriro -1.9224 30.0904;Gasabo -1.7962 30.1389;Gasagara -1.8575 30.2238;Gasanze -1.8836 30.0955;Gasharu -1.901 30.1105;Gasura -1.8371 30.113;Gatunga -1.8638 30.0991;Gicaca -1.8823 30.2501;Indatemwa -1.8068 30.1563;Kabaliza -1.8353 30.1715;Kabuga -1.9745 30.2287;Kabuye -1.8861 30.0597;Kacyatwa -1.836 30.1886;Kagugu -1.9029 30.0792;Kamatamu -1.9415 30.0889;Kamukina -1.9489 30.0903;Kamutwa -1.9365 30.0707;Karuruma -1.9134 30.0421;Kibagabaga -1.932 30.1216;Kibara -1.8666 30.2409;Kibaza -1.9317 30.0762;Kibenga -1.9409 30.183;Kidashya -1.8543 30.0596;Kigabiro -1.8507 30.2038;Kinyaga -1.9299 30.1525;Kinyana -1.9113 30.253;Masoro -1.9473 30.1505;Mbandazi -1.9239 30.2241;Muko -1.8782 30.001;Mukuyu -1.8973 30.1862;Munini -1.8841 30.2246;Murama -1.9138 30.1084;Murambi -1.8815 30.2046;Muremure -1.8683 30.1143;Musave -1.9228 30.1704;Musezero -1.9144 30.0663;Mvuzo -1.8795 30.1448;Ngara -1.8971 30.1331;Ngiryi -1.8448 30.0776;Nkusi -1.8561 30.0026;Nkuzuzu -1.8632 30.176;Nyabikenke -1.9018 30.1551;Nyabisindu -1.9479 30.1106;Nyabuliba -1.9185 30.0279;Nyagahinga -1.9775 30.2038;Nyagasozi -1.8465 30.1501;Nyagatovu -1.9467 30.1195;Nyakabungo -1.8807 30.0276;Nyamabuye -1.9358 30.0403;Nyamitanga -1.8969 30.0129;Nyamugari -1.9266 30.044;Nyarutarama -1.938 30.1014;Rudashya -1.9603 30.2005;Rugando -1.958 30.093;Ruhanga -1.9408 30.2533;Ruhango -1.9218 30.0552;Rukiri -1.9618 30.1033;Sha -1.8284 30.095;Shango -1.8301 30.1326',
  },
  {
    name: 'Kicukiro',
    inKigali: true,
    town: [-2.0089, 30.1437],
    sectors: 'Gahanga -2.0316 30.1097;Gatenga -1.9982 30.0829;Gikondo -1.9732 30.0787;Kagarama -1.9977 30.1134;Kanombe -1.9977 30.145;Kicukiro -1.9718 30.0972;Kigarama -1.9875 30.0646;Masaka -2.0223 30.2032;Niboye -1.9764 30.1138;Nyarugunga -1.9745 30.158',
    cells: 'Ayabaraya -2.0455 30.2194;Busanza -2.0088 30.1456;Bwerankori -1.9904 30.0656;Cyimo -1.9971 30.2044;Gako -2.0014 30.2231;Gasharu -1.9695 30.0972;Gatare -1.9827 30.1162;Gitaraga -2.0048 30.1832;Kabeza -1.9703 30.1225;Kagasa -2.0133 30.1196;Kagina -1.9667 30.094;Kagunga -1.9859 30.0764;Kamashashi -1.9829 30.1711;Kanserege -1.9732 30.0809;Karama -1.9998 30.1564;Karambo -1.9839 30.0843;Karembure -2.0198 30.0882;Karugira -1.9726 30.0729;Kinunga -1.9634 30.0791;Mbabe -2.0217 30.1885;Murinja -2.0478 30.1068;Muyange -2.0014 30.1259;Ngoma -1.9724 30.0952;Nonko -1.9678 30.1523;Nunga -2.04 30.0901;Nyakabanda -1.9648 30.1109;Nyanza -1.9904 30.0922;Nyarurama -2.0097 30.0762;Rubirizi -1.982 30.1347;Rukatsa -1.9969 30.103;Rusheshe -2.0422 30.2001;Rwabutenge -2.0344 30.1318;Rwampara -1.9668 30.073;Rwimbogo -1.9627 30.1351',
  },
  {
    name: 'Nyanza',
    inKigali: false,
    town: [-2.3519, 29.7509],
    sectors: 'Busasamana -2.3592 29.7545;Busoro -2.277 29.936;Cyabakamyi -2.2917 29.6495;Kibilizi -2.3731 29.9092;Kigoma -2.2989 29.8224;Mukingo -2.2864 29.7283;Muyira -2.3452 29.8477;Ntyazo -2.4245 29.8737;Nyagisozi -2.3582 29.6356;Rwabicuma -2.3576 29.7',
  },
  {
    name: 'Gisagara',
    inKigali: false,
    town: [-2.5971, 29.8374],
    sectors: 'Gikonko -2.4767 29.8615;Gishubi -2.5806 29.8998;Kansi -2.6921 29.7915;Kibirizi -2.6331 29.7919;Kigembe -2.7384 29.7602;Mamba -2.4809 29.9295;Muganza -2.6576 29.8895;Mugombwa -2.7011 29.8368;Mukindo -2.7392 29.8603;Musha -2.5243 29.8426;Ndora -2.5971 29.8374;Nyanza -2.7872 29.7336;Save -2.5565 29.7889',
  },
  {
    name: 'Nyaruguru',
    inKigali: false,
    town: [-2.6556, 29.5658],
    sectors: 'Busanze -2.7867 29.526;Cyahinda -2.7543 29.5954;Kibeho -2.6556 29.5658;Kivu -2.6063 29.422;Mata -2.5944 29.5664;Muganza -2.6669 29.4355;Munini -2.7252 29.5457;Ngera -2.706 29.6943;Ngoma -2.764 29.6825;Nyabimata -2.7243 29.4016;Nyagisozi -2.7631 29.6309;Ruheru -2.7746 29.4373;Ruramba -2.5787 29.5194;Rusenge -2.6768 29.6296',
  },
  {
    name: 'Huye',
    inKigali: false,
    town: [-2.5967, 29.7392],
    sectors: 'Gishamvu -2.654 29.6964;Huye -2.5821 29.6973;Karama -2.605 29.6455;Kigoma -2.4745 29.6432;Kinazi -2.4129 29.786;Maraba -2.5423 29.6301;Mbazi -2.5468 29.7288;Mukura -2.6654 29.7415;Ngoma -2.6019 29.7339;Ruhashya -2.5002 29.7444;Rusatira -2.4675 29.7836;Rwaniro -2.432 29.7077;Simbi -2.5024 29.6816;Tumba -2.6283 29.7414',
  },
  {
    name: 'Nyamagabe',
    inKigali: false,
    town: [-2.464, 29.5739],
    sectors: 'Buruhukiro -2.4472 29.3688;Cyanika -2.4286 29.6163;Gasaka -2.4738 29.5648;Gatare -2.3776 29.3841;Kaduha -2.3422 29.5208;Kamegeri -2.519 29.5669;Kibirizi -2.4462 29.5279;Kibumbwe -2.3997 29.5295;Kitabi -2.546 29.4227;Mbazi -2.3751 29.5898;Mugano -2.2798 29.5115;Musange -2.2673 29.5726;Musebeya -2.3962 29.466;Mushubi -2.3105 29.448;Nkomane -2.3187 29.3815;Tare -2.5218 29.5061;Uwinkingi -2.4948 29.4061',
  },
  {
    name: 'Ruhango',
    inKigali: false,
    town: [-2.2246, 29.7909],
    sectors: 'Bweramana -2.2271 29.7071;Byimana -2.154 29.7472;Kabagali -2.2249 29.6136;Kinazi -2.1871 29.9196;Kinihira -2.1768 29.6416;Mbuye -2.1457 29.8404;Mwendo -2.1499 29.6783;Ntongwe -2.2401 29.8751;Ruhango -2.2255 29.7921',
  },
  {
    name: 'Muhanga',
    inKigali: false,
    town: [-2.0744, 29.7567],
    sectors: 'Cyeza -2.0169 29.7799;Kabacuzi -1.9478 29.7446;Kibangu -1.8587 29.6911;Kiyumba -1.8793 29.7626;Muhanga -2.0389 29.7223;Mushishiro -2.0099 29.6635;Nyabinoni -1.7728 29.6867;Nyamabuye -2.0874 29.7411;Nyarusange -2.0846 29.6613;Rongi -1.8107 29.7417;Rugendabari -1.9413 29.6885;Shyogwe -2.1091 29.7772',
  },
  {
    name: 'Kamonyi',
    inKigali: false,
    town: [-1.9657, 29.9846],
    sectors: 'Gacurabwenge -1.9995 29.8954;Karama -1.9444 29.8496;Kayenzi -1.8901 29.8401;Kayumbu -1.9535 29.8071;Mugina -2.1289 29.9732;Musambira -2.024 29.8395;Ngamba -1.883 29.9078;Nyamiyaga -2.0837 29.9151;Nyarubaka -2.0866 29.8354;Rugarika -2.0223 29.9633;Rukoma -1.9333 29.9119;Runda -1.9483 29.967',
  },
  {
    name: 'Karongi',
    inKigali: false,
    town: [-2.0603, 29.3478],
    sectors: 'Bwishyura -2.0826 29.3647;Gashari -2.1608 29.5126;Gishyita -2.1547 29.29;Gitesi -2.1327 29.4199;Mubuga -2.1161 29.3128;Murambi -2.1689 29.5693;Murundi -2.1051 29.5739;Mutuntu -2.2483 29.4181;Rubengera -2.0571 29.4226;Rugabano -2.0985 29.4894;Ruganda -2.2144 29.4822;Rwankuba -2.1704 29.3701;Twumba -2.2399 29.3506',
  },
  {
    name: 'Rutsiro',
    inKigali: false,
    town: [-1.9504, 29.3854],
    sectors: 'Boneza -1.905 29.3022;Gihango -1.9504 29.3854;Kigeyo -1.8231 29.3267;Kivumu -1.7799 29.3034;Manihira -1.9433 29.4352;Mukura -2.0204 29.4902;Murunda -1.8789 29.4205;Musasa -1.9389 29.3446;Mushonyi -1.8641 29.3275;Mushubati -1.9985 29.4067;Nyabirasi -1.773 29.3833;Ruhango -1.8533 29.3898;Rusebeya -1.9374 29.4825',
  },
  {
    name: 'Rubavu',
    inKigali: false,
    town: [-1.6791, 29.2664],
    sectors: 'Bugeshi -1.5404 29.3756;Busasamana -1.5896 29.3377;Cyanzarwe -1.6349 29.3182;Gisenyi -1.6867 29.2591;Kanama -1.7073 29.3939;Kanzenze -1.6481 29.3866;Mudende -1.5999 29.384;Nyakiriba -1.674 29.3542;Nyamyumba -1.7371 29.2888;Nyundo -1.7245 29.3373;Rubavu -1.6601 29.2891;Rugerero -1.6907 29.3008',
  },
  {
    name: 'Nyabihu',
    inKigali: false,
    town: [-1.6111, 29.4969],
    sectors: 'Bigogwe -1.6329 29.4296;Jenda -1.5836 29.4699;Jomba -1.7258 29.578;Kabatwa -1.549 29.421;Karago -1.6466 29.4996;Kintobo -1.6064 29.556;Mukamira -1.5942 29.5138;Muringa -1.7334 29.4947;Rambura -1.6876 29.4863;Rugera -1.6228 29.6111;Rurembo -1.6573 29.5766;Shyira -1.6943 29.6103',
  },
  {
    name: 'Ngororero',
    inKigali: false,
    town: [-1.8628, 29.6254],
    sectors: 'Bwira -1.9474 29.5717;Gatumba -1.9505 29.633;Hindiro -1.8002 29.599;Kabaya -1.7755 29.5523;Kageyo -1.8702 29.5811;Kavumu -1.856 29.5268;Matyazo -1.7597 29.6299;Muhanda -1.8068 29.4763;Muhororo -1.8995 29.6341;Ndaro -1.995 29.5811;Ngororero -1.8336 29.646;Nyange -2.0464 29.5958;Sovu -1.9142 29.5254',
  },
  {
    name: 'Rusizi',
    inKigali: false,
    town: [-2.4846, 28.9075],
    sectors: 'Bugarama -2.7053 29.0285;Butare -2.5361 29.1639;Bweyeye -2.5846 29.2778;Gashonga -2.5949 28.9334;Giheke -2.4589 28.955;Gihundwe -2.4586 28.9205;Gikundamvura -2.6309 29.0442;Gitambi -2.5965 28.9904;Kamembe -2.4923 28.9144;Muganza -2.6436 29.0197;Mururu -2.522 28.9042;Nkanka -2.4118 28.9368;Nkombo -2.3971 28.9079;Nkungu -2.5294 28.98;Nyakabuye -2.5632 29.0305;Nyakarenzo -2.5476 28.9258;Nzahaha -2.6641 28.9507;Rwimbogo -2.6357 28.9757',
  },
  {
    name: 'Nyamasheke',
    inKigali: false,
    town: [-2.3558, 29.1122],
    sectors: 'Bushekeri -2.4397 29.1015;Bushenge -2.4258 28.9888;Cyato -2.4034 29.2594;Gihombo -2.1995 29.2358;Kagano -2.3558 29.1122;Kanjongo -2.3422 29.1668;Karambi -2.3237 29.2726;Karengera -2.5131 29.0566;Kirimbi -2.261 29.2283;Macuba -2.3044 29.1952;Mahembe -2.2405 29.2851;Nyabitekeri -2.3381 29.027;Rangiro -2.4342 29.177;Ruharambuga -2.4684 29.0289;Shangi -2.3937 29.0266',
  },
  {
    name: 'Rulindo',
    inKigali: false,
    town: [-1.7152, 29.9033],
    sectors: 'Base -1.641 29.8975;Burega -1.7312 30.0368;Bushoki -1.7018 29.9079;Buyoga -1.6972 30.0243;Cyinzuzi -1.7596 30.0106;Cyungo -1.6124 29.919;Kinihira -1.6626 29.9651;Kisaro -1.6433 30.0357;Masoro -1.8041 30.0641;Mbogo -1.7671 29.9565;Murambi -1.8176 30.0308;Ngoma -1.815 29.9893;Ntarabana -1.7832 30.0968;Rukozo -1.6349 29.9512;Rusiga -1.8106 29.9368;Shyrongi -1.8654 29.9532;Tumba -1.7078 29.9511',
  },
  {
    name: 'Gakenke',
    inKigali: false,
    town: [-1.6703, 29.7852],
    sectors: 'Busengo -1.6332 29.7162;Coko -1.7817 29.8104;Cyabingo -1.5855 29.6945;Gakenke -1.6703 29.7852;Gashenyi -1.6459 29.8499;Janja -1.669 29.7023;Kamubuga -1.5805 29.8019;Karambo -1.6273 29.8246;Kivuruga -1.6058 29.7482;Mataba -1.7215 29.7569;Minazi -1.7394 29.7895;Mugunga -1.6921 29.6538;Muhondo -1.8109 29.8865;Muyongwe -1.7432 29.8908;Muzo -1.7088 29.7074;Nemba -1.6206 29.7872;Ruli -1.827 29.8393;Rusasa -1.6252 29.6545;Rushashi -1.7157 29.8544',
  },
  {
    name: 'Musanze',
    inKigali: false,
    town: [-1.4995, 29.6335],
    sectors: 'Busogo -1.5596 29.5618;Cyuve -1.474 29.6557;Gacaca -1.5023 29.6974;Gashaki -1.5333 29.747;Gataraga -1.5355 29.5147;Kimonyi -1.5238 29.5926;Kinigi -1.4338 29.5496;Muhoza -1.5126 29.6452;Muko -1.545 29.6195;Musanze -1.4779 29.5811;Nkotsi -1.5759 29.6188;Nyange -1.4278 29.6256;Remera -1.542 29.7194;Rwaza -1.5589 29.6671;Shingiro -1.4988 29.5176',
  },
  {
    name: 'Burera',
    inKigali: false,
    town: [-1.4555, 29.8287],
    sectors: 'Bungwe -1.4919 29.9683;Butaro -1.3958 29.8513;Cyanika -1.3751 29.7218;Cyeru -1.5135 29.8264;Gahunga -1.4254 29.6823;Gatebe -1.5354 29.948;Gitovu -1.4914 29.7814;Kagogo -1.3804 29.7677;Kinoni -1.4611 29.7391;Kinyababa -1.3797 29.8081;Kivuye -1.4663 29.9022;Nemba -1.5772 29.8691;Rugarama -1.4228 29.7345;Rugengabari -1.5446 29.7978;Ruhunde -1.5633 29.9187;Rusarabuye -1.4555 29.8287;Rwerere -1.5089 29.8697',
  },
  {
    name: 'Gicumbi',
    inKigali: false,
    town: [-1.5763, 30.0675],
    sectors: 'Bukure -1.8127 30.2223;Bwisige -1.5548 30.1374;Byumba -1.5713 30.048;Cyumba -1.4788 30.0148;Giti -1.7771 30.2414;Kageyo -1.632 30.0868;Kaniga -1.4386 30.0481;Manyagiro -1.5336 29.9994;Miyove -1.6151 29.9801;Mukarange -1.4891 30.0679;Muko -1.7126 30.2231;Mutete -1.7161 30.0959;Nyamiyaga -1.681 30.1425;Nyankenke -1.5929 30.0042;Rubaya -1.4683 29.9953;Rukomo -1.6157 30.1222;Rushaki -1.4752 30.1071;Rutare -1.736 30.1552;Ruvune -1.6402 30.185;Rwamiko -1.7703 30.1873;Shangasha -1.5337 30.0803',
  },
  {
    name: 'Rwamagana',
    inKigali: false,
    town: [-1.9487, 30.4347],
    sectors: 'Fumbwe -1.8608 30.2833;Gahengeri -1.9502 30.305;Gishali -1.8989 30.4101;Karenge -2.0833 30.3131;Kigabiro -1.9787 30.4404;Muhazi -1.8892 30.4528;Munyaga -2.0326 30.4553;Munyiginya -1.9159 30.3736;Musha -1.9046 30.3352;Muyumbu -1.9943 30.2691;Mwulire -1.9786 30.3813;Nyakaliro -2.0505 30.2553;Nzige -2.0281 30.3294;Rubona -2.0446 30.3986',
  },
  {
    name: 'Nyagatare',
    inKigali: false,
    town: [-1.2952, 30.3226],
    sectors: 'Gatunda -1.4063 30.199;Karama -1.3621 30.1823;Karangazi -1.4223 30.5041;Katabagemu -1.4695 30.3138;Kiyombe -1.4192 30.1228;Matimba -1.1183 30.439;Mimuri -1.4656 30.2313;Mukama -1.4676 30.1849;Musheri -1.123 30.378;Nyagatare -1.3408 30.3459;Rukomo -1.3656 30.2657;Rwempasha -1.2169 30.3261;Rwimiyaga -1.2635 30.4704;Tabagwe -1.2982 30.2346',
  },
  {
    name: 'Gatsibo',
    inKigali: false,
    town: [-1.5603, 30.3934],
    sectors: 'Gasange -1.8043 30.2927;Gatsibo -1.6026 30.2447;Gitoki -1.6404 30.3358;Kabarore -1.5603 30.3934;Kageyo -1.6595 30.2655;Kiramuruzi -1.8229 30.3992;Kiziguro -1.7577 30.4127;Muhura -1.7466 30.2948;Murambi -1.8102 30.3468;Ngarama -1.5309 30.2652;Nyagihanga -1.5531 30.2018;Remera -1.709 30.3277;Rugarama -1.6977 30.4024;Rwimbogo -1.5609 30.6058',
  },
  {
    name: 'Kayonza',
    inKigali: false,
    town: [-1.9509, 30.5205],
    sectors: 'Gahini -1.7858 30.5891;Kabare -2.0495 30.6573;Kabarondo -2.0248 30.5454;Mukarange -1.904 30.5064;Murama -2.0332 30.6025;Murundi -1.69 30.6176;Mwiri -1.8371 30.7125;Ndego -1.9902 30.744;Nyamirama -1.95 30.5293;Rukara -1.8005 30.4725;Ruramira -1.9988 30.4987;Rwinkwavu -1.9449 30.6215',
  },
  {
    name: 'Kirehe',
    inKigali: false,
    town: [-2.2595, 30.6363],
    sectors: 'Gahara -2.3418 30.5162;Gatore -2.3321 30.5736;Kigarama -2.3505 30.6968;Kigina -2.2602 30.7031;Kirehe -2.2595 30.6363;Mahama -2.2621 30.8274;Mpanga -2.0945 30.8233;Musaza -2.3426 30.6173;Mushikiri -2.1932 30.6596;Nasho -2.1133 30.7232;Nyamugari -2.3132 30.7857;Nyarubuye -2.2074 30.7573',
  },
  {
    name: 'Ngoma',
    inKigali: false,
    town: [-2.1597, 30.5427],
    sectors: 'Gashanda -2.1757 30.4714;Jarama -2.2794 30.3768;Karembo -2.1289 30.45;Kazo -2.213 30.4985;Kibungo -2.1357 30.5687;Mugesera -2.1185 30.3695;Murama -2.2243 30.5581;Mutenderi -2.2837 30.4795;Remera -2.0829 30.5347;Rukira -2.1601 30.6136;Rukumberi -2.1707 30.3137;Rurenge -2.106 30.4979;Sake -2.2279 30.407;Zaza -2.1595 30.4056',
  },
  {
    name: 'Bugesera',
    inKigali: false,
    town: [-2.2042, 30.1449],
    sectors: 'Gashora -2.2411 30.2489;Juru -2.1082 30.2183;Kamabuye -2.39 30.1401;Mareba -2.2579 30.0626;Mayange -2.2426 30.1571;Musenyi -2.1886 30.0297;Mwogo -2.0708 30.1473;Ngeruka -2.3209 30.1023;Ntarama -2.0946 30.0565;Nyamata -2.1439 30.098;Nyarugenge -2.307 29.9989;Rilima -2.171 30.2001;Ruhuha -2.3186 30.0584;Rweru -2.317 30.2769;Shyara -2.2558 29.9983',
  },
];
