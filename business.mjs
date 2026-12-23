// LocalBusiness con todos sus subtipos y los tipos habituales de empresa de schema.org.
const EMPRESAS = new Set(
  `
  AccountingService AdultEntertainment Airline AmusementPark AnimalShelter ArchiveOrganization
  ArtGallery Attorney AutoBodyShop AutoDealer AutoPartsStore AutoRental AutoRepair AutoWash
  AutomatedTeller AutomotiveBusiness Bakery BankOrCreditUnion BarOrPub BeautySalon BedAndBreakfast
  BikeStore BookStore BowlingAlley Brewery CafeOrCoffeeShop Campground Casino ChildCare
  ClothingStore CollegeOrUniversity ComedyClub ComputerStore ConvenienceStore Cooperative
  Corporation CovidTestingFacility DaySpa Dentist DepartmentStore DiagnosticLab Distillery
  DryCleaningOrLaundry EducationalOrganization Electrician ElectronicsStore EmergencyService
  EmploymentAgency EntertainmentBusiness ExerciseGym FastFoodRestaurant FinancialService FireStation
  Florist FoodEstablishment FurnitureStore GardenStore GasStation GeneralContractor GolfCourse
  GovernmentOffice GroceryStore HVACBusiness HairSalon HardwareStore HealthAndBeautyBusiness
  HealthClub HobbyShop HomeAndConstructionBusiness HomeGoodsStore Hospital Hostel Hotel HousePainter
  IceCreamShop IndividualPhysician InsuranceAgency InternetCafe JewelryStore LegalService Library
  LiquorStore LocalBusiness Locksmith LodgingBusiness MedicalBusiness MedicalClinic
  MedicalOrganization MensClothingStore MobilePhoneStore Motel MotorcycleDealer MotorcycleRepair
  MovieRentalStore MovieTheater MovingCompany MusicStore NGO NailSalon NewsMediaOrganization
  NightClub Notary OfficeEquipmentStore OnlineBusiness OnlineMarketplace OnlineStore Optician
  Organization OutletStore PawnShop PetStore Pharmacy Physician PhysiciansOffice Plumber
  PoliceStation PostOffice Preschool ProfessionalService PublicSwimmingPool RadioStation
  RealEstateAgent RecyclingCenter Resort Restaurant RoofingContractor School SelfStorage ShoeStore
  ShoppingCenter SkiResort SportingGoodsStore SportsActivityLocation SportsClub SportsOrganization
  StadiumOrArena Store TattooParlor TelevisionStation TennisComplex TireShop
  TouristInformationCenter ToyStore TravelAgency VacationRental VeterinaryCare WholesaleStore Winery
  `
    .trim()
    .split(/\s+/),
);

// Only consider explicit entities, not e.g. the publisher of a nested review.
export function companies(document) {
  const found = [], todo = [document];
  while (todo.length) {
    const node = todo.pop();
    if (!node || typeof node !== 'object') continue;
    if (Array.isArray(node)) {
      for (const entry of node) todo.push(entry);
      continue;
    }
    if (node['@graph']) todo.push(node['@graph']);
    if ([node['@type']].flat().some(t => typeof t === 'string' &&
        EMPRESAS.has(t.replace(/^https?:\/\/schema\.org\//, '')))) found.push(node);
  }
  return found;
}

export function identifies(company, host) {
  if (!host || typeof company.name !== 'string' || !company.name.trim() ||
      typeof company.url !== 'string') return false;
  const url = URL.parse(company.url);
  const normalize = h => h.toLowerCase().replace(/^www\./, '');
  return !!url && ['https:', 'http:'].includes(url.protocol) &&
    normalize(url.hostname) === normalize(host);
}
